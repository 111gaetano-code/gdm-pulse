import ActivityKit
import AlarmKit
import SwiftUI
import UIKit

/// O despertador do iPhone (AlarmKit): toca com o aparelho no silencioso e com Foco ligado, mesmo com o app fechado.
/// Quem decide os horários é o motor.js; aqui a lista do iPhone é acertada com a dele, mexendo só no que mudou.
/// O horário faz parte do identificador de cada alarme. Assim o que o iPhone tem marcado se lê direto dele, sem anotação nossa que possa ficar velha.
final class Despertador {
    private weak var motor: Motor?
    private var olhando = false
    init(motor: Motor) { self.motor = motor }

    private static let manha = "6D647000-0000-4000-8000-", teste = "6D647001-0000-4000-8000-"
    private static func id(_ p: String, _ t: Int) -> UUID? { UUID(uuidString: p + String(format: "%012X", t)) }
    private static func hora(_ i: UUID, _ p: String) -> Int? { i.uuidString.hasPrefix(p) ? Int(i.uuidString.suffix(12), radix: 16) : nil }

    @available(iOS 26.1, *) struct Nada: AlarmMetadata {}

    func faz(_ op: String, _ a: [String: Any]) async throws -> [String: Any] {
        if op == "ajustes" {
            await MainActor.run { if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) } }
            return [:]
        }
        guard #available(iOS 26.1, *) else { return ["pode": "velho", "marc": [Int](), "toca": [Int]()] }
        let m = AlarmManager.shared; vigia()
        switch op {
        case "estado": return estado()
        case "pede": _ = try await m.requestAuthorization(); return estado()
        case "acerta": return await acerta(Set((a["ts"] as? [NSNumber] ?? []).map(\.intValue)))
        case "testa":
            guard m.authorizationState == .authorized else { return estado() }
            for x in try m.alarms where Self.hora(x.id, Self.teste) != nil { try? m.cancel(id: x.id) }
            try await marca(Self.teste, Int(Date().timeIntervalSince1970) + ((a["seg"] as? NSNumber)?.intValue ?? 10), "Teste do despertador"); return estado()
        case "para":
            for x in try m.alarms where x.state == .alerting { try? m.stop(id: x.id) }
            return estado()
        default: throw NSError(domain: "GDM", code: 1, userInfo: [NSLocalizedDescriptionKey: "não conheço \(op)"])
        }
    }

    @available(iOS 26.1, *) private func estado() -> [String: Any] {
        let m = AlarmManager.shared, pode = switch m.authorizationState { case .authorized: "sim"; case .denied: "nao"; default: "falta" }
        guard pode == "sim" else { return ["pode": pode, "marc": [Int](), "toca": [Int]()] } // sem permissão nada toca, então nada conta como marcado
        let l = (try? m.alarms) ?? []
        return ["pode": pode, "marc": l.filter { $0.state != .alerting }.compactMap { Self.hora($0.id, Self.manha) }.sorted(),
                "toca": l.filter { $0.state == .alerting }.compactMap { Self.hora($0.id, Self.manha) ?? Self.hora($0.id, Self.teste) }]
    }

    /// Põe o que falta, tira o que sobrou e devolve o que o iPhone diz que ficou. O que está tocando, ou já passou da hora, não é mexido.
    /// Sem permissão não marca nada: marcar faria o iPhone abrir o pedido sozinho, fora de hora.
    @available(iOS 26.1, *) private func acerta(_ quer: Set<Int>) async -> [String: Any] {
        let m = AlarmManager.shared; var erro = ""
        if m.authorizationState == .authorized {
            // Primeiro põe, depois tira: se o app for fechado no meio, sobra alarme, nunca falta.
            let l = (try? m.alarms) ?? [], tem = Set(l.compactMap { Self.hora($0.id, Self.manha) }), agora = Date().timeIntervalSince1970
            do { for t in quer.subtracting(tem).sorted() where Double(t) > agora + 1 { try await marca(Self.manha, t, "Hora de acordar") } } catch { erro = "\(error)"; motor?.anota("despertador: \(error)") }
            for x in l where x.state != .alerting { if let t = Self.hora(x.id, Self.manha), !quer.contains(t), Double(t) > agora { try? m.cancel(id: x.id) } }
        }
        var o = estado(); o["erro"] = erro; return o
    }

    @available(iOS 26.1, *) private func marca(_ p: String, _ t: Int, _ titulo: LocalizedStringResource) async throws {
        guard let i = Self.id(p, t) else { return }
        let a = AlarmAttributes<Nada>(presentation: AlarmPresentation(alert: AlarmPresentation.Alert(title: titulo)), metadata: Nada(), tintColor: Color(red: 1, green: 0.725, blue: 0.588))
        _ = try await AlarmManager.shared.schedule(id: i, configuration: .alarm(schedule: .fixed(Date(timeIntervalSince1970: Double(t))), attributes: a))
    }

    /// Começou a tocar, parou, ou ele mudou a permissão nos Ajustes: o motor fica sabendo na hora.
    @available(iOS 26.1, *) private func vigia() {
        if olhando { return }
        olhando = true
        Task { [weak motor] in for await _ in AlarmManager.shared.alarmUpdates { motor?.despMudou() } }
        Task { [weak motor] in for await _ in AlarmManager.shared.authorizationUpdates { motor?.despMudou() } }
    }
}
