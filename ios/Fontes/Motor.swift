import BackgroundTasks
import Foundation
import JavaScriptCore
import UIKit
import UserNotifications

/// Liga o Bluetooth, os arquivos e os cálculos (motor.js). Vive enquanto o app viver, com ou sem tela.
final class Motor {
    static let shared = Motor()
    static let tarefa = "br.gdm.pulse.atualiza"
    let q = DispatchQueue(label: "gdm.motor", qos: .userInitiated)
    let cofre = Cofre()
    private(set) lazy var copia = Copia(cofre, motor: q)
    private(set) lazy var saude = Saude(motor: self)
    private(set) lazy var despertador = Despertador(motor: self)
    weak var tela: Ponte?
    var aAbrir: String? // tela pedida por um aviso antes de a página carregar
    private var js: JSContext!
    private var m: JSValue!
    private var radioBT: Radio!
    private var respostas: [Int: (String?, String?) -> Void] = [:]
    private var pedido = 0
    private var ocupado = UIBackgroundTaskIdentifier.invalid
    private var vezes = 0
    let simulado = ProcessInfo.processInfo.arguments.contains("-simular")

    func liga() { q.async { self.monta() } }

    private func monta() {
        guard js == nil else { return }
        js = JSContext()
        js.exceptionHandler = { [weak self] _, e in self?.anota("erro no motor: \(e?.toString() ?? "?") \(e?.objectForKeyedSubscript("stack")?.toString() ?? "")") }
        radioBT = Radio(fila: q, motor: self)
        let h = JSValue(newObjectIn: js)!

        let send: @convention(block) (Int, String) -> Void = { [weak self] id, hex in self?.radioBT.envia(id, Data(hex: hex)) }
        let subscribe: @convention(block) (Int) -> Void = { [weak self] id in self?.radioBT.inscreve(id) }
        let connect: @convention(block) () -> Void = { [weak self] in self?.radioBT.conecta() }
        let forget: @convention(block) () -> Void = { [weak self] in self?.radioBT.esquece() }
        let drop: @convention(block) () -> Void = { [weak self] in self?.radioBT.larga() }
        let hrOn: @convention(block) (Bool) -> Void = { [weak self] v in self?.radioBT.batimentoPublico(v) }
        let known: @convention(block) () -> Bool = { [weak self] in self?.radioBT.temPulseira ?? false }
        let timer: @convention(block) (Int, Double) -> Void = { [weak self] id, ms in
            self?.q.asyncAfter(deadline: .now() + ms / 1000) { self?.js.objectForKeyedSubscript("gdmTick")?.call(withArguments: [id]) }
        }
        let load: @convention(block) (String, String) -> String? = { [weak self] s, k in self?.cofre.texto(s, k) }
        let save: @convention(block) (String, String, String) -> Bool = { [weak self] s, k, v in self?.cofre.grava(s, k, Data(v.utf8)) ?? false }
        let del: @convention(block) (String, String) -> Void = { [weak self] s, k in self?.cofre.apaga(s, k) }
        let keys: @convention(block) (String) -> String = { [weak self] s in Motor.json(self?.cofre.chaves(s) ?? []) }
        let loadB64: @convention(block) (String, String) -> String? = { [weak self] s, k in self?.cofre.dados(s, k)?.base64EncodedString() }
        let saveB64: @convention(block) (String, String, String) -> Bool = { [weak self] s, k, v in
            guard let d = Data(base64Encoded: v) else { return false }
            return self?.cofre.grava(s, k, d) ?? false
        }
        let append: @convention(block) (String, String, String) -> Bool = { [weak self] s, k, v in
            guard let d = Data(base64Encoded: v) else { return false }
            return self?.cofre.acrescenta(s, k, d) ?? false
        }
        let emit: @convention(block) (String) -> Void = { [weak self] j in self?.tela?.recado(j) }
        let log: @convention(block) (String) -> Void = { t in NSLog("GDM %@", t) }
        let busy: @convention(block) (Bool) -> Void = { [weak self] b in self?.segura(b) }
        let ask: @convention(block) () -> Void = { UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in } }
        let notify: @convention(block) (String, String, String, Double, String) -> Void = { id, titulo, texto, seg, tipo in
            let c = UNMutableNotificationContent(); c.title = titulo; c.body = texto; c.sound = .default; c.categoryIdentifier = tipo
            let t = seg > 0 ? UNTimeIntervalNotificationTrigger(timeInterval: seg, repeats: false) : nil
            UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: c, trigger: t))
        }
        let unnotify: @convention(block) (String) -> Void = { id in UNUserNotificationCenter.current().removePendingNotificationRequests(withIdentifiers: [id]) }
        let reply: @convention(block) (Int, JSValue, JSValue) -> Void = { [weak self] id, r, e in
            guard let f = self?.respostas.removeValue(forKey: id) else { return }
            f(r.isString ? r.toString() : nil, e.isString ? e.toString() : nil)
        }
        let cop: @convention(block) (Int, String, String) -> Void = { [weak self] id, op, t in
            guard let self else { return }
            let c = self.copia, a = (try? JSONSerialization.jsonObject(with: Data(t.utf8))) as? [String: Any] ?? [:]
            c.fila.async {
                var r: String?, e: String?
                do { r = Motor.json(try c.faz(op, a)) } catch { e = error.localizedDescription }
                self.q.async { self.chama("copR", [id, (r as Any?) ?? NSNull(), (e as Any?) ?? NSNull()]) }
            }
        }
        // Treinos do Apple Watch: o Saude.swift lê, o motor.js decide o que fazer com eles.
        let sau: @convention(block) (Int, String, String) -> Void = { [weak self] id, op, t in
            guard let self else { return }
            let s = self.saude, a = (try? JSONSerialization.jsonObject(with: Data(t.utf8))) as? [String: Any] ?? [:]
            Task {
                var r: String?, e: String?
                do { r = Motor.json(["r": try await s.faz(op, a)]) } catch { e = Saude.motivo(error) }
                let x = r, y = e
                self.q.async { self.chama("sauR", [id, (x as Any?) ?? NSNull(), (y as Any?) ?? NSNull()]) }
            }
        }
        let desp: @convention(block) (Int, String, String) -> Void = { [weak self] id, op, t in
            guard let self else { return }
            let d = self.despertador, a = (try? JSONSerialization.jsonObject(with: Data(t.utf8))) as? [String: Any] ?? [:]
            Task {
                var r: String?, e: String?
                do { r = Motor.json(try await d.faz(op, a)) } catch { e = "\(error)" }
                let x = r, y = e
                self.q.async { self.chama("despR", [id, (x as Any?) ?? NSNull(), (y as Any?) ?? NSNull()]) }
            }
        }
        h.setObject(desp, forKeyedSubscript: "desp" as NSString)
        h.setObject(sau, forKeyedSubscript: "saude" as NSString)
        h.setObject(cop, forKeyedSubscript: "cop" as NSString)
        h.setObject(send, forKeyedSubscript: "send" as NSString)
        h.setObject(subscribe, forKeyedSubscript: "subscribe" as NSString)
        h.setObject(connect, forKeyedSubscript: "connect" as NSString)
        h.setObject(forget, forKeyedSubscript: "forget" as NSString)
        h.setObject(drop, forKeyedSubscript: "drop" as NSString)
        h.setObject(hrOn, forKeyedSubscript: "hrOn" as NSString)
        h.setObject(known, forKeyedSubscript: "known" as NSString)
        h.setObject(timer, forKeyedSubscript: "timer" as NSString)
        h.setObject(load, forKeyedSubscript: "load" as NSString)
        h.setObject(save, forKeyedSubscript: "save" as NSString)
        h.setObject(del, forKeyedSubscript: "del" as NSString)
        h.setObject(keys, forKeyedSubscript: "keys" as NSString)
        h.setObject(loadB64, forKeyedSubscript: "loadB64" as NSString)
        h.setObject(saveB64, forKeyedSubscript: "saveB64" as NSString)
        h.setObject(append, forKeyedSubscript: "append" as NSString)
        h.setObject(emit, forKeyedSubscript: "emit" as NSString)
        h.setObject(log, forKeyedSubscript: "log" as NSString)
        h.setObject(busy, forKeyedSubscript: "busy" as NSString)
        h.setObject(ask, forKeyedSubscript: "ask" as NSString)
        h.setObject(notify, forKeyedSubscript: "notify" as NSString)
        h.setObject(unnotify, forKeyedSubscript: "unnotify" as NSString)
        h.setObject(reply, forKeyedSubscript: "reply" as NSString)
        js.setObject(h, forKeyedSubscript: "host" as NSString)
        for f in ["core", "copia", "motor"] + (simulado ? ["simula"] : []) { roda(f) }
        m = js.evaluateScript("var M = GDMMotor(host, Pulse); M")
        if simulado { js.evaluateScript("GDMSimulaSinais(host, Pulse, M, \(ProcessInfo.processInfo.arguments.contains("-sinais")))"); js.evaluateScript("GDMSimulaAcordou(host, M, \(ProcessInfo.processInfo.arguments.contains("-acordou")))"); js.evaluateScript("var S = GDMSimula(host, Pulse, M, {})"); if ProcessInfo.processInfo.arguments.contains("-corrida") { js.evaluateScript("GDMSimulaCorrida(Pulse, M, S.o)") }; if ProcessInfo.processInfo.arguments.contains("-ativ") { js.evaluateScript("GDMSimulaAtiv(host, Pulse, M, S.o)") }; if ProcessInfo.processInfo.arguments.contains("-parado") { js.evaluateScript("GDMSimulaParado(host, Pulse, M, S.o)") }; js.evaluateScript("host.connect()"); if ProcessInfo.processInfo.arguments.contains("-semana") { js.evaluateScript("GDMSimulaSemana(host, Pulse, M)") }; if ProcessInfo.processInfo.arguments.contains("-viagem") { js.evaluateScript("GDMSimulaViagem(host, Pulse, M)") }; if ProcessInfo.processInfo.arguments.contains("-provar-saude") { Task { await self.saude.prova() } }; if ProcessInfo.processInfo.arguments.contains("-provar-copia") { js.evaluateScript("GDMProvaCopia(host, Pulse, M)") }; if ProcessInfo.processInfo.arguments.contains("-provar-despertador") { js.evaluateScript("GDMProvaDesp(host, Pulse, M)") } } else { radioBT.inicio() }
    }

    private func roda(_ nome: String) {
        guard let u = Bundle.main.url(forResource: nome, withExtension: "js", subdirectory: "web"), let s = try? String(contentsOf: u, encoding: .utf8) else { NSLog("GDM falta %@.js", nome); return }
        js.evaluateScript(s, withSourceURL: u)
    }

    static func json(_ x: Any) -> String { (try? JSONSerialization.data(withJSONObject: x)).flatMap { String(data: $0, encoding: .utf8) } ?? "[]" }

    private func chama(_ f: String, _ a: [Any]) { _ = m?.invokeMethod(f, withArguments: a) }

    // MARK: vindo do rádio (já na fila q)
    func radio(_ s: String, _ t: String) { chama("radio", [s, t]) }
    func info(_ u: String, _ t: String) { chama("info", [u, t]) }
    func pronta() { chama("ready", []) }
    func caiu(_ t: String) { chama("gone", [t]) }
    func enviado(_ id: Int, _ e: String?) { chama("sent", [id, (e as Any?) ?? NSNull()]) }
    func dados(_ canal: String, _ d: Data) { chama("data", [canal, d.hex]) }
    func batimento(_ d: Data) { chama("hr", [d.hex]) }
    func saudeVeio() { chama("saude", []) }
    func despMudou() { q.async { self.chama("despMuda", []) } }
    func anota(_ t: String) { NSLog("GDM %@", t) }

    // MARK: vindo da tela
    func pede(_ op: String, _ args: String, _ fim: @escaping (String?, String?) -> Void) {
        q.async {
            self.pedido += 1; self.respostas[self.pedido] = fim
            self.chama("call", [self.pedido, op, args])
        }
    }

    func abre(_ v: String) {
        if let t = tela, t.viva { t.recado("{\"k\":\"abre\",\"v\":\"\(v)\"}") } else { aAbrir = v }
    }

    func visivel(_ v: Bool) {
        pede("visivel", "[\(v)]") { _, _ in }
        if v { q.async { if !self.simulado { self.radioBT?.confere() } } }
    }

    /// O iOS chama de tempos em tempos com a tela apagada: confere a conexão e busca o que faltar.
    func acorda() async {
        await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in
            var feito = false
            let fim = { if !feito { feito = true; c.resume() } }
            q.async {
                if !self.simulado { self.radioBT?.confere() }
                self.chama("wake", [])
                self.q.asyncAfter(deadline: .now() + 20) { fim() }
            }
        }
    }

    static func agenda() {
        let r = BGAppRefreshTaskRequest(identifier: tarefa)
        r.earliestBeginDate = Date(timeIntervalSinceNow: 30 * 60)
        try? BGTaskScheduler.shared.submit(r)
    }

    /// Pede ao iOS mais tempo enquanto a pulseira entrega o histórico.
    private func segura(_ b: Bool) {
        DispatchQueue.main.async {
            self.vezes += b ? 1 : -1
            let app = UIApplication.shared
            if self.vezes > 0, self.ocupado == .invalid {
                self.ocupado = app.beginBackgroundTask(withName: "historico") { app.endBackgroundTask(self.ocupado); self.ocupado = .invalid }
            } else if self.vezes <= 0, self.ocupado != .invalid {
                app.endBackgroundTask(self.ocupado); self.ocupado = .invalid
            }
        }
    }
}

extension Data {
    var hex: String {
        let t = Array("0123456789abcdef".utf8); var o = [UInt8](); o.reserveCapacity(count * 2)
        for b in self { o.append(t[Int(b >> 4)]); o.append(t[Int(b & 15)]) }
        return String(decoding: o, as: UTF8.self)
    }
    init(hex s: String) {
        let u = Array(s.utf8); var o = [UInt8](); o.reserveCapacity(u.count / 2)
        func v(_ c: UInt8) -> UInt8 { c >= 97 ? c - 87 : c >= 65 ? c - 55 : c - 48 }
        var i = 0; while i + 1 < u.count { o.append(v(u[i]) << 4 | v(u[i + 1])); i += 2 }
        self.init(o)
    }
}
