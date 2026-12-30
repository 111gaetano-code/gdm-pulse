import CoreLocation
import Foundation
import HealthKit
import UIKit

/// Lê do app Saúde os treinos gravados no Apple Watch: horário, distância, trajeto e batimento. Só lê, nunca grava, e nada sai do iPhone.
/// Quem decide o que fazer com eles é o motor.js. Nada aqui roda antes de a pessoa ligar "Treinos do Apple Watch".
final class Saude {
    private let loja = HKHealthStore()
    private unowned let motor: Motor
    private var vigias: [HKObserverQuery] = []
    private var devendo: [HKObserverQueryCompletionHandler] = []
    private var abriu: NSObjectProtocol?
    private static let bpm = HKUnit.count().unitDivided(by: .minute())

    struct Falha: Error { let t: String; init(_ t: String) { self.t = t } }

    init(motor: Motor) { self.motor = motor }

    private static var tipos: Set<HKObjectType> {
        [HKObjectType.workoutType(), HKSeriesType.workoutRoute(), HKQuantityType(.heartRate), HKQuantityType(.distanceWalkingRunning), HKQuantityType(.distanceCycling)]
    }

    /// "trancado": o iPhone está bloqueado e o Saúde não abre. "falta": ainda não foi pedido. "sem": este app não tem a permissão da Apple, ou o aparelho não tem o Saúde.
    static func motivo(_ e: Error) -> String {
        if let f = e as? Falha { return f.t }
        guard let h = e as? HKError else { return e.localizedDescription }
        switch h.code {
        case .errorDatabaseInaccessible: return "trancado"
        case .errorAuthorizationNotDetermined: return "falta"
        case .errorAuthorizationDenied, .errorHealthDataUnavailable, .errorHealthDataRestricted: return "sem"
        default: return h.localizedDescription
        }
    }

    func faz(_ op: String, _ a: [String: Any]) async throws -> Any {
        if op == "pronto" { solta(); return true }
        guard HKHealthStore.isHealthDataAvailable() else { throw Falha("sem") }
        switch op {
        case "estado": return try await loja.statusForAuthorizationRequest(toShare: [], read: Self.tipos) == .shouldRequest ? "falta" : "feito"
        case "pede": try await loja.requestAuthorization(toShare: [], read: Self.tipos); return true
        case "vigia": try await vigia(); return true
        case "solta": await larga(); return true
        case "lista": return try await lista(a["de"] as? Double ?? 0, a["ate"] as? Double ?? Date().timeIntervalSince1970)
        case "treino": return try await treino(a["id"] as? String ?? "")
        default: throw Falha("não conheço \(op)")
        }
    }

    // MARK: treinos

    private static func doRelogio(_ s: HKSample) -> Bool { (s.sourceRevision.productType ?? "").hasPrefix("Watch") }

    private func rotas(_ w: HKWorkout) async throws -> [HKWorkoutRoute] {
        let d = HKSampleQueryDescriptor(predicates: [.workoutRoute(HKQuery.predicateForObjects(from: w))], sortDescriptors: [SortDescriptor(\.startDate)])
        return try await d.result(for: loja)
    }

    private func lista(_ de: Double, _ ate: Double) async throws -> [[String: Any]] {
        let p = HKQuery.predicateForSamples(withStart: Date(timeIntervalSince1970: de), end: Date(timeIntervalSince1970: ate), options: [])
        let l = try await HKSampleQueryDescriptor(predicates: [.workout(p)], sortDescriptors: [SortDescriptor(\.startDate)]).result(for: loja)
        var o: [[String: Any]] = []
        for w in l where Self.doRelogio(w) {
            var x: [String: Any] = ["id": w.uuid.uuidString, "t0": Int(w.startDate.timeIntervalSince1970.rounded()), "t1": Int(w.endDate.timeIntervalSince1970.rounded()), "pau": Self.pausas(w)]
            if let t = Self.nome(w.workoutActivityType) { x["tipo"] = t }
            for t in [HKQuantityType(.distanceWalkingRunning), HKQuantityType(.distanceCycling)] {
                if let m = w.statistics(for: t)?.sumQuantity()?.doubleValue(for: .meter()), m > 20 { x["km"] = (m / 10).rounded() / 100 }
            }
            if let s = w.metadata?[HKMetadataKeyElevationAscended] as? HKQuantity { x["sub"] = s.doubleValue(for: .meter()).rounded() }
            x["dentro"] = w.metadata?[HKMetadataKeyIndoorWorkout] as? Bool ?? false
            x["rotas"] = try await rotas(w).map { $0.uuid.uuidString }
            o.append(x)
        }
        return o
    }

    /// Pausas à mão e a pausa automática do relógio, em segundos: [[de, até]].
    private static func pausas(_ w: HKWorkout) -> [[Int]] {
        var o: [[Int]] = [], de: Date?
        for e in (w.workoutEvents ?? []).sorted(by: { $0.dateInterval.start < $1.dateInterval.start }) {
            switch e.type {
            case .pause, .motionPaused: if de == nil { de = e.dateInterval.start }
            case .resume, .motionResumed: if let d = de { o.append([Int(d.timeIntervalSince1970), Int(e.dateInterval.start.timeIntervalSince1970)]); de = nil }
            default: break
            }
        }
        if let d = de { o.append([Int(d.timeIntervalSince1970), Int(w.endDate.timeIntervalSince1970)]) }
        return o
    }

    private func treino(_ id: String) async throws -> [String: Any] {
        guard let u = UUID(uuidString: id) else { throw Falha("treino inválido") }
        guard let w = try await HKSampleQueryDescriptor(predicates: [.workout(HKQuery.predicateForObject(with: u))], sortDescriptors: [], limit: 1).result(for: loja).first else { throw Falha("o treino não está mais no Saúde") }
        var p: [[Double]] = []
        for r in try await rotas(w) {
            for l in try await pontos(r) { p.append([l.timestamp.timeIntervalSince1970.rounded(), l.coordinate.latitude, l.coordinate.longitude, l.altitude, l.horizontalAccuracy]) }
        }
        p.sort { $0[0] < $1[0] }
        var h = try await batimentos(HKQuery.predicateForObjects(from: w), todos: true)
        if h.isEmpty { h = try await batimentos(HKQuery.predicateForSamples(withStart: w.startDate, end: w.endDate, options: []), todos: false) }
        h.sort { $0[0] < $1[0] }
        return ["p": p, "h": h]
    }

    private func pontos(_ r: HKWorkoutRoute) async throws -> [CLLocation] {
        try await withCheckedThrowingContinuation { c in
            var o: [CLLocation] = [], fim = false
            loja.execute(HKWorkoutRouteQuery(route: r) { _, l, acabou, e in
                if fim { return }
                if let e { fim = true; c.resume(throwing: e); return }
                o += l ?? []
                if acabou { fim = true; c.resume(returning: o) }
            })
        }
    }

    /// O relógio guarda várias leituras num registro só. Esta consulta abre cada uma. Sem "todos", só valem as que vieram de um relógio.
    private func batimentos(_ p: NSPredicate, todos: Bool) async throws -> [[Double]] {
        try await withCheckedThrowingContinuation { c in
            var o: [[Double]] = [], fim = false
            let q = HKQuantitySeriesSampleQuery(quantityType: HKQuantityType(.heartRate), predicate: p) { _, v, i, s, acabou, e in
                if fim { return }
                if let e { fim = true; c.resume(throwing: e); return }
                if let v, let i, todos || s.map(Self.doRelogio) ?? false { o.append([i.start.timeIntervalSince1970.rounded(), v.doubleValue(for: Self.bpm).rounded()]) }
                if acabou { fim = true; c.resume(returning: o) }
            }
            q.includeSample = !todos
            loja.execute(q)
        }
    }

    // MARK: avisar quando chega treino novo, também com a tela apagada

    private func vigia() async throws {
        guard await comeca() else { return }
        for t in [HKObjectType.workoutType(), HKSeriesType.workoutRoute()] as [HKSampleType] {
            let v = HKObserverQuery(sampleType: t, predicate: nil) { [weak self] _, pronto, e in
                guard let self, e == nil else { pronto(); return }
                self.motor.q.async {
                    self.devendo.append(pronto); self.motor.saudeVeio()
                    // Se o motor não responder, o iPhone não pode ficar esperando: ele deixaria de acordar o app.
                    self.motor.q.asyncAfter(deadline: .now() + 25) { self.paga() }
                }
            }
            motor.q.async { self.vigias.append(v) }
            loja.execute(v)
            do { try await loja.enableBackgroundDelivery(for: t, frequency: .immediate) } catch { motor.anota("Saúde sem aviso em segundo plano: \(error.localizedDescription)") }
        }
    }

    private func comeca() async -> Bool {
        await withCheckedContinuation { c in
            motor.q.async {
                if self.abriu != nil { c.resume(returning: false); return }
                self.abriu = NotificationCenter.default.addObserver(forName: UIApplication.protectedDataDidBecomeAvailableNotification, object: nil, queue: nil) { [weak self] _ in
                    guard let m = self?.motor else { return }
                    m.q.async { m.saudeVeio() }
                }
                c.resume(returning: true)
            }
        }
    }

    private func larga() async {
        motor.q.async {
            self.vigias.forEach { self.loja.stop($0) }; self.vigias = []
            if let a = self.abriu { NotificationCenter.default.removeObserver(a); self.abriu = nil }
        }
        try? await loja.disableAllBackgroundDelivery()
        solta()
    }

    private func solta() { motor.q.async { self.paga() } }
    private func paga() { let l = devendo; devendo = []; l.forEach { $0() } }

    // MARK: nomes

    private static func nome(_ t: HKWorkoutActivityType) -> String? {
        switch t {
        case .running: "Corrida a pé"
        case .walking, .hiking: "Caminhada"
        case .cycling, .handCycling: "Bicicleta"
        case .traditionalStrengthTraining, .coreTraining: "Academia"
        case .functionalStrengthTraining, .highIntensityIntervalTraining, .crossTraining, .mixedCardio: "Funcional"
        case .soccer: "Futebol"
        case .tennis, .pickleball: "Tênis ou padel"
        case .swimming: "Natação"
        case .rowing: "Remo"
        case .elliptical: "Elíptico"
        case .stairClimbing, .stairs, .stepTraining: "Escada"
        case .yoga: "Yoga"
        case .pilates: "Pilates"
        case .boxing, .kickboxing, .martialArts: "Luta"
        case .basketball: "Basquete"
        case .volleyball: "Vôlei"
        case .golf: "Golfe"
        case .surfingSports: "Surfe"
        case .jumpRope: "Pular corda"
        default: nil
        }
    }

    /// Só no teste (-provar-saude): sem a permissão da Apple, cada pedido tem que responder com um motivo, sem derrubar o app.
    func prova() async {
        for op in ["estado", "lista", "treino", "vigia", "pronto", "solta"] {
            do { motor.anota("prova saude: \(op) respondeu \(try await faz(op, ["id": UUID().uuidString]))") } catch { motor.anota("prova saude: \(op) recusou com \(Self.motivo(error))") }
        }
        motor.anota("prova saude: FIM")
    }
}
