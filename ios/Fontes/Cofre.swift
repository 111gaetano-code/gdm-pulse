import Foundation

/// Guarda tudo em arquivos dentro do app. Continua gravando com o iPhone bloqueado (depois do primeiro desbloqueio).
final class Cofre {
    let base: URL
    private let fm = FileManager.default

    init() {
        let dir = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        base = dir.appendingPathComponent("dados", isDirectory: true)
        try? fm.createDirectory(at: base, withIntermediateDirectories: true,
                                attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
    }

    private func limpo(_ s: String) -> String { String(s.filter { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-" || $0 == "_") }) }

    private func pasta(_ store: String) -> URL {
        let p = base.appendingPathComponent(limpo(store), isDirectory: true)
        if !fm.fileExists(atPath: p.path) {
            try? fm.createDirectory(at: p, withIntermediateDirectories: true,
                                    attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
        }
        return p
    }

    private func arquivo(_ store: String, _ key: String) -> URL { pasta(store).appendingPathComponent(limpo(key)) }

    func dados(_ store: String, _ key: String) -> Data? { try? Data(contentsOf: arquivo(store, key)) }

    func grava(_ store: String, _ key: String, _ d: Data) -> Bool {
        do {
            try d.write(to: arquivo(store, key), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            return true
        } catch { return false }
    }

    /// Acrescenta no fim e só devolve true com os bytes no disco: é isso que libera a pulseira a apagar o bloco.
    func acrescenta(_ store: String, _ key: String, _ d: Data) -> Bool {
        let u = arquivo(store, key)
        if !fm.fileExists(atPath: u.path) { return grava(store, key, d) }
        do {
            let h = try FileHandle(forWritingTo: u)
            defer { try? h.close() }
            let fim = try h.seekToEnd()
            do {
                try h.write(contentsOf: d)
                try h.synchronize()
            } catch {
                try? h.truncate(atOffset: fim)
                return false
            }
            return true
        } catch { return false }
    }

    func apaga(_ store: String, _ key: String) { try? fm.removeItem(at: arquivo(store, key)) }

    func chaves(_ store: String) -> [String] {
        let l = (try? fm.contentsOfDirectory(atPath: pasta(store).path)) ?? []
        return l.filter { !$0.hasPrefix(".") }.sorted()
    }

    func texto(_ store: String, _ key: String) -> String? { dados(store, key).flatMap { String(data: $0, encoding: .utf8) } }
}
