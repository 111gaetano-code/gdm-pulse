import CryptoKit
import Foundation

/// Arquivos da cópia de segurança. Quem decide o que copiar, guardar e juntar é o copia.js; aqui só se lê e se grava, fora da fila do Bluetooth.
/// Cada pacote leva no nome a impressão digital do conteúdo, então uma cópia pela metade nunca encosta em uma cópia boa.
final class Copia {
    struct Falha: LocalizedError {
        let t: String
        init(_ t: String) { self.t = t }
        var errorDescription: String? { t }
    }

    static let lojas = ["hours", "days", "sessions", "ecg", "gps", "kv"]
    private static let chave = "pastaCopia", pastaNome = "GDM Pulse", partes = "partes"
    let fila = DispatchQueue(label: "gdm.copia", qos: .utility)
    private let cofre: Cofre
    private let motor: DispatchQueue
    private let fm = FileManager.default
    private let aqui: URL, palco: URL

    init(_ cofre: Cofre, motor: DispatchQueue) {
        self.cofre = cofre
        self.motor = motor
        let raiz = cofre.base.deletingLastPathComponent()
        aqui = raiz.appendingPathComponent("copias", isDirectory: true)
        palco = raiz.appendingPathComponent("palco", isDirectory: true)
    }

    // MARK: pasta escolhida pela pessoa, fora do app

    /// Guarda a permissão da pasta escolhida no seletor do iPhone. Vale até o app ser apagado.
    static func escolhe(_ u: URL) throws {
        let abriu = u.startAccessingSecurityScopedResource()
        defer { if abriu { u.stopAccessingSecurityScopedResource() } }
        UserDefaults.standard.set(try u.bookmarkData(), forKey: chave)
    }

    private func pasta() throws -> URL {
        guard let b = UserDefaults.standard.data(forKey: Self.chave) else { throw Falha("sem-pasta") }
        var velho = false
        guard let u = try? URL(resolvingBookmarkData: b, bookmarkDataIsStale: &velho) else { throw Falha("pasta-sumiu") }
        if velho { try? Self.escolhe(u) }
        return u
    }

    /// A pasta pode ser a que já tem cópias ou uma acima dela.
    private func raiz(_ p: URL) -> URL {
        let nomes = (try? fm.contentsOfDirectory(atPath: p.path)) ?? []
        return p.lastPathComponent == Self.pastaNome || nomes.contains { $0.contains(".gdmcopia") } ? p : p.appendingPathComponent(Self.pastaNome, isDirectory: true)
    }

    private func com<T>(_ d: String, _ f: (URL) throws -> T) throws -> T {
        if d == "aqui" {
            try cria(aqui.appendingPathComponent(Self.partes, isDirectory: true)); foraDoBackup(aqui)
            return try f(aqui)
        }
        let p = try pasta(), abriu = p.startAccessingSecurityScopedResource()
        defer { if abriu { p.stopAccessingSecurityScopedResource() } }
        guard fm.fileExists(atPath: p.path) else { throw Falha("pasta-sumiu") }
        return try f(raiz(p))
    }

    private func cria(_ u: URL) throws {
        try fm.createDirectory(at: u, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
    }

    /// As cópias de dentro repetem dados que o backup do iPhone já leva.
    private func foraDoBackup(_ u: URL) { var x = u, v = URLResourceValues(); v.isExcludedFromBackup = true; try? x.setResourceValues(v) }

    // MARK: leitura e gravação, combinadas com o iCloud quando a pasta é de lá

    private func arquivo(_ r: URL, _ f: String) throws -> URL {
        guard !f.isEmpty, !f.hasPrefix("."), !f.contains(".."), f.allSatisfy({ $0.isASCII && ($0.isLetter || $0.isNumber || "-_.".contains($0)) }) else { throw Falha("estragada") }
        return f.hasSuffix(".gdm") ? r.appendingPathComponent(Self.partes, isDirectory: true).appendingPathComponent(f) : r.appendingPathComponent(f)
    }

    private func combina(_ d: String, _ f: (NSFileCoordinator) -> NSError?) throws {
        if d == "aqui" { return }
        let c = NSFileCoordinator(), prazo = DispatchWorkItem { c.cancel() }
        DispatchQueue.global().asyncAfter(deadline: .now() + 90, execute: prazo)
        defer { prazo.cancel() }
        if let e = f(c) { throw e.code == NSUserCancelledError ? Falha("demorou") : e }
    }

    private func le(_ d: String, _ u: URL) throws -> Data {
        if d == "aqui" { return try Data(contentsOf: u) }
        var r: Result<Data, Error> = .failure(Falha("demorou"))
        try combina(d) { c in var e: NSError?; c.coordinate(readingItemAt: u, options: [], error: &e) { x in r = Result { try Data(contentsOf: x) } }; return e }
        return try r.get()
    }

    /// Grava e lê de volta. Só vale se o que está no disco for igual ao que saiu daqui.
    private func grava(_ d: String, _ u: URL, _ dados: Data) throws {
        if d == "aqui" {
            try dados.write(to: u, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        } else {
            try fm.createDirectory(at: u.deletingLastPathComponent(), withIntermediateDirectories: true)
            var r: Result<Void, Error> = .failure(Falha("demorou"))
            try combina(d) { c in
                var e: NSError?
                c.coordinate(writingItemAt: u, options: .forReplacing, error: &e) { x in
                    r = Result { do { try dados.write(to: x, options: .atomic) } catch { try dados.write(to: x) } }
                }
                return e
            }
            try r.get()
        }
        guard try le(d, u) == dados else { throw Falha("não conferiu") }
    }

    private func digital(_ d: Data) -> String { SHA256.hash(data: d).map { String(format: "%02x", $0) }.joined() }

    /// Arquivos que o iCloud tirou do iPhone aparecem como ".nome.icloud": existem, mas sem tamanho.
    private func conteudo(_ u: URL) -> [[Any]] {
        let l = (try? fm.contentsOfDirectory(at: u, includingPropertiesForKeys: [.fileSizeKey])) ?? []
        return l.compactMap { x -> [Any]? in
            let n = x.lastPathComponent
            if n.hasPrefix("."), n.hasSuffix(".icloud") { return [String(n.dropFirst().dropLast(7)), -1] }
            if n.hasPrefix(".") { return nil }
            return [n, (try? x.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? -1]
        }
    }

    // MARK: pedidos do copia.js, sempre na fila daqui

    func faz(_ op: String, _ a: [String: Any]) throws -> Any {
        func s(_ k: String) -> String { a[k] as? String ?? "" }
        let d = s("d")
        switch op {
        case "lista": return lista()
        case "dest": return try com(d) { r in destino(d, r) }
        case "guarda": return try com(d) { r in try guarda(d, r, s("nome"), a["itens"] as? [String] ?? []) }
        case "grava": // a primeira linha é a impressão digital do resto
            let t = Data(s("t").utf8)
            try com(d) { r in try grava(d, arquivo(r, s("f")), Data((digital(t) + "\n").utf8) + t) }
            return [:] as [String: Any]
        case "le":
            let b = try com(d) { r in try le(d, arquivo(r, s("f"))) }
            guard b.count > 65, b[b.startIndex + 64] == 10, String(data: b.prefix(64), encoding: .utf8) == digital(Data(b.dropFirst(65))), let t = String(data: b.dropFirst(65), encoding: .utf8) else { throw Falha("estragada") }
            return ["t": t]
        case "apaga":
            try com(d) { r in for f in a["l"] as? [String] ?? [] { try tira(d, arquivo(r, f)) } }
            return [:] as [String: Any]
        case "abre":
            let b = try com(d) { r in try le(d, arquivo(r, s("f"))) }
            guard digital(b) == s("sha") else { throw Falha("estragada") }
            return ["q": try abre(b)]
        case "junta": return try junta()
        case "palco": return Dictionary(uniqueKeysWithValues: Self.lojas.map { ($0, nomes(palco.appendingPathComponent($0))) })
        case "pega":
            let b = try Data(contentsOf: item(palco, s("k")))
            return a["b"] == nil ? ["t": String(data: b, encoding: .utf8) ?? ""] : ["b": b.base64EncodedString()]
        case "limpa": if fm.fileExists(atPath: palco.path) { try fm.removeItem(at: palco) }; return [:] as [String: Any]
        case "solta": UserDefaults.standard.removeObject(forKey: Self.chave); return [:] as [String: Any]
        case "teste" where ProcessInfo.processInfo.arguments.contains("-simular"): return try teste(s("x"))
        default: throw Falha("não conheço \(op)")
        }
    }

    private func nomes(_ u: URL) -> [String] { ((try? fm.contentsOfDirectory(atPath: u.path)) ?? []).filter { !$0.hasPrefix(".") }.sorted() }

    private func lista() -> [String: Any] {
        var o: [String: Any] = [:]
        for l in Self.lojas {
            let u = cofre.base.appendingPathComponent(l), x = (try? fm.contentsOfDirectory(at: u, includingPropertiesForKeys: [.fileSizeKey, .contentModificationDateKey], options: .skipsHiddenFiles)) ?? []
            o[l] = x.compactMap { f -> [Any]? in
                guard let v = try? f.resourceValues(forKeys: [.fileSizeKey, .contentModificationDateKey]) else { return nil }
                return [f.lastPathComponent, v.fileSize ?? 0, Int((v.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000)]
            }
        }
        o["livre"] = (try? cofre.base.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]).volumeAvailableCapacityForImportantUsage).map { Int($0) } ?? 0
        return o
    }

    private func destino(_ d: String, _ r: URL) -> [String: Any] {
        let c = r.pathComponents, onde = d == "aqui" ? "app" : c.contains("Mobile Documents") ? "icloud" : c.contains("File Provider Storage") ? "iphone" : "outro"
        let q = r.lastPathComponent == Self.pastaNome ? r.deletingLastPathComponent() : r
        var nome = (try? q.resourceValues(forKeys: [.localizedNameKey]).localizedName) ?? q.lastPathComponent
        if nome == "com~apple~CloudDocs" { nome = "iCloud Drive" } else if nome == "File Provider Storage" { nome = "No Meu iPhone" }
        return ["onde": onde, "nome": nome, "copias": conteudo(r).filter { ($0[0] as? String ?? "").hasSuffix(".gdmcopia") }, "partes": conteudo(r.appendingPathComponent(Self.partes))]
    }

    /// Pacote: para cada item, tamanho do nome, nome, tamanho dos dados e dados. Depois comprime tudo.
    private func guarda(_ d: String, _ r: URL, _ nome: String, _ itens: [String]) throws -> [String: Any] {
        var b = Data(), q = 0
        func n(_ x: Int) { withUnsafeBytes(of: UInt32(x).littleEndian) { b.append(contentsOf: $0) } }
        for i in itens {
            let u = try item(cofre.base, i)
            if !fm.fileExists(atPath: u.path) { continue }
            var x = try Data(contentsOf: u) // se existe e não abre, a cópia inteira para aqui
            if i.hasPrefix("hours/") { x = x.prefix(x.count - x.count % 20) } // nunca meio registro
            n(i.utf8.count); b.append(contentsOf: i.utf8); n(x.count); b.append(x); q += 1
        }
        let z = try (b as NSData).compressed(using: .zlib) as Data, h = digital(z), f = "\(nome)-\(h.prefix(16)).gdm", u = try arquivo(r, f)
        if (try? le(d, u)) != z { try grava(d, u, z) }
        return ["f": f, "sha": h, "tam": z.count, "bruto": b.count, "q": q]
    }

    private func item(_ base: URL, _ k: String) throws -> URL {
        let p = k.split(separator: "/", omittingEmptySubsequences: false)
        guard p.count == 2, Self.lojas.contains(String(p[0])), !p[1].isEmpty, p[1].allSatisfy({ $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-" || $0 == "_") }) else { throw Falha("estragada") }
        return base.appendingPathComponent(String(p[0]), isDirectory: true).appendingPathComponent(String(p[1]))
    }

    private func abre(_ z: Data) throws -> Int {
        guard let b = try? (z as NSData).decompressed(using: .zlib) as Data else { throw Falha("estragada") }
        let t = [UInt8](b); var i = 0, q = 0
        func n() throws -> Int {
            guard i + 4 <= t.count else { throw Falha("estragada") }
            defer { i += 4 }
            return Int(t[i]) | Int(t[i + 1]) << 8 | Int(t[i + 2]) << 16 | Int(t[i + 3]) << 24
        }
        func bytes(_ c: Int) throws -> Data {
            guard c >= 0, i + c <= t.count else { throw Falha("estragada") }
            defer { i += c }
            return Data(t[i ..< i + c])
        }
        while i < t.count {
            guard let k = String(data: try bytes(n()), encoding: .utf8) else { throw Falha("estragada") }
            let x = try bytes(n()), u = try item(palco, k)
            try cria(u.deletingLastPathComponent()); if q == 0 { foraDoBackup(palco) }
            try x.write(to: u, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication]); q += 1
        }
        return q
    }

    /// Põe no lugar só as horas que não existem no app. As que existem e são diferentes voltam para o copia.js juntar registro a registro.
    private func junta() throws -> [String: Any] {
        let p = palco.appendingPathComponent("hours"), alvo = cofre.base.appendingPathComponent("hours", isDirectory: true)
        try cria(alvo)
        var novos: [String] = [], dif: [String] = []
        for k in nomes(p) {
            let de = try item(palco, "hours/" + k), para = alvo.appendingPathComponent(k)
            var entrou = false
            // Na fila do motor, para nunca cruzar com um registro chegando da pulseira.
            motor.sync { if !fm.fileExists(atPath: para.path), (try? fm.moveItem(at: de, to: para)) != nil { entrou = true } }
            if entrou { novos.append(k); continue }
            guard fm.fileExists(atPath: para.path) else { throw Falha("o iPhone não gravou os registros") }
            if !fm.contentsEqual(atPath: de.path, andPath: para.path) { dif.append(k) }
        }
        return ["novos": novos, "dif": dif]
    }

    private func tira(_ d: String, _ u: URL) throws {
        if d == "aqui" { if fm.fileExists(atPath: u.path) { try fm.removeItem(at: u) }; return }
        var r: Result<Void, Error> = .success(())
        try combina(d) { c in var e: NSError?; c.coordinate(writingItemAt: u, options: .forDeleting, error: &e) { x in r = Result { if self.fm.fileExists(atPath: x.path) { try self.fm.removeItem(at: x) } } }; return e }
        try r.get()
    }

    /// Só na prova do simulador: escolhe uma pasta, estraga um pacote ou esvazia o app, como se ele tivesse sido apagado.
    private func teste(_ x: String) throws -> [String: Any] {
        let fora = fm.temporaryDirectory.appendingPathComponent("fora", isDirectory: true)
        switch x {
        case "pasta": try fm.createDirectory(at: fora, withIntermediateDirectories: true); try Self.escolhe(fora)
        case "estraga":
            try com("fora") { r in
                for f in nomes(r.appendingPathComponent(Self.partes)) where f.hasPrefix("d-") {
                    let u = try arquivo(r, f); var b = try Data(contentsOf: u); b[b.count / 2] ^= 255; try b.write(to: u)
                }
            }
        case "esvazia": try motor.sync { for l in Self.lojas where l != "kv" { let u = cofre.base.appendingPathComponent(l); if fm.fileExists(atPath: u.path) { try fm.removeItem(at: u) } } }
        default: break
        }
        return [:]
    }
}
