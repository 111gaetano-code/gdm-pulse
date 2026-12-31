import XCTest

/// O caminho dele no despertador, com o AlarmKit de verdade: ligar, permitir, testar o som, travar a tela, ver tocar e parar.
/// As fotos vão para /tmp/toque, que no simulador é a pasta do próprio computador.
final class Toque: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "br.gdm.pulse"), mola = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    func foto(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/toque/\(n).png")) }
    func arvore(_ a: XCUIApplication, _ n: String) { try? a.debugDescription.write(toFile: "/tmp/toque/\(n).txt", atomically: true, encoding: .utf8) }
    func diz(_ t: String) { NSLog("TOQUE %@", t) }
    func acha(_ a: XCUIElement, _ t: String) -> XCUIElement { a.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", t)).firstMatch }
    func toca(_ e: XCUIElement, _ oque: String, _ s: Double = 60) { XCTAssert(e.waitForExistence(timeout: s), "não achei " + oque); e.tap() }

    override func setUp() { continueAfterFailure = false; try? FileManager.default.createDirectory(atPath: "/tmp/toque", withIntermediateDirectories: true) }

    func testDespertador() throws {
        app.launchArguments = ["-simular", "-aba", "despertador"]; app.launch()
        // A primeira abertura numa máquina fria leva mais de um minuto, e a tela ainda se arruma quando a pulseira simulada termina de entregar.
        XCTAssert(app.webViews.buttons["Vibração"].firstMatch.waitForExistence(timeout: 300), "a tela não abriu"); sleep(12); foto("1-abriu"); arvore(app, "1-app")
        let sim = mola.buttons.matching(NSPredicate(format: "label IN %@", ["Allow", "Permitir"])).firstMatch, som = app.webViews.buttons["Som"].firstMatch
        func liga(_ n: String) { // a área da chave inclui o texto; a bolinha fica na ponta direita
            let c = app.webViews.switches.matching(NSPredicate(format: "label BEGINSWITH %@", "Tocar no iPhone")).firstMatch
            XCTAssert(c.waitForExistence(timeout: 60), "não achei a chave"); c.coordinate(withNormalizedOffset: CGVector(dx: 0.93, dy: 0.5)).tap(); for _ in 0..<60 { if sim.exists || som.exists || app.webViews.buttons["Abrir os Ajustes do iPhone"].exists { break }; sleep(2) }; foto(n) // numa máquina fria a resposta já levou mais de 30 segundos
        }
        liga("2-pedido"); diz("pergunta do iPhone: \(sim.exists)")
        if sim.exists { sim.tap(); sleep(4) } else {
            // O simulador do iOS 27 nega sem perguntar (visto em 30/12/2026, e relatado por outros). No aparelho a pergunta aparece. Aqui vai pelo caminho de quem negou: o botão dos Ajustes.
            toca(app.webViews.buttons["Abrir os Ajustes do iPhone"].firstMatch, "o botão dos Ajustes", 60); let aj = XCUIApplication(bundleIdentifier: "com.apple.Preferences"); XCTAssert(aj.wait(for: .runningForeground, timeout: 90), "os Ajustes não abriram"); _ = aj.staticTexts.firstMatch.waitForExistence(timeout: 120); sleep(6); foto("2-ajustes-a"); arvore(aj, "2-ajustes-a")
            // Os Ajustes abrem devagar e às vezes param no começo da lista: aí o caminho é Apps, GDM Pulse.
            func chave() -> XCUIElement { aj.switches.matching(NSPredicate(format: "label CONTAINS[c] %@", "alarm")).firstMatch }
            func desce(_ t: String, _ exato: Bool) -> Bool { let e = aj.descendants(matching: .any).matching(NSPredicate(format: exato ? "label == %@" : "label CONTAINS %@", t)).firstMatch; for _ in 0..<8 { if e.exists && e.isHittable { e.tap(); sleep(5); return true }; aj.swipeUp(); sleep(1) }; return false }
            if !chave().waitForExistence(timeout: 20) {
                if !acha(aj, "GDM Pulse").exists { diz("Apps: \(desce("Apps", true))"); foto("2-ajustes-b"); arvore(aj, "2-ajustes-b") }
                diz("GDM Pulse: \(desce("GDM Pulse", false))"); foto("2-ajustes-c"); arvore(aj, "2-ajustes-c")
            }
            let a = chave(); XCTAssert(a.waitForExistence(timeout: 30), "não achei Alarmes nos Ajustes"); a.coordinate(withNormalizedOffset: CGVector(dx: 0.93, dy: 0.5)).tap(); sleep(3); foto("2-ajustes-ligado")
            app.activate(); XCTAssert(app.webViews.buttons["Vibração"].firstMatch.waitForExistence(timeout: 120)); sleep(6); foto("2-voltou"); diz("a tela percebeu a permissão: \(!app.webViews.buttons["Abrir os Ajustes do iPhone"].exists)"); liga("2-agora-sim")
        }
        XCTAssert(som.waitForExistence(timeout: 30), "não ligou"); foto("3-ligado"); arvore(app, "3-app")
        // tela bloqueada, app aberto e tela de início: o som é do iPhone nos três; aqui se vê o que aparece
        continueAfterFailure = true // um falhar não esconde os outros
        for (i, onde) in ["bloqueado", "aberto", "inicio"].enumerated() {
            app.activate(); toca(app.webViews.buttons["Som"].firstMatch, "Testar, Som"); XCTAssert(acha(app, "Trave a tela").waitForExistence(timeout: 10))
            if onde == "bloqueado" { XCUIDevice.shared.perform(NSSelectorFromString("pressLockButton")) } else if onde == "inicio" { XCUIDevice.shared.press(.home) }
            let viu = acha(mola, "Teste do despertador").waitForExistence(timeout: 30); sleep(2); foto("\(4 + i)-\(onde)"); diz("\(onde): o iPhone mostrou \(viu ? "SIM" : "NAO")")
            arvore(mola, onde)
            XCTAssert(viu, "não apareceu: " + onde)
            if onde == "bloqueado" { XCUIDevice.shared.press(.home); sleep(1) }
            app.activate(); let para = app.webViews.buttons["Parar"].firstMatch
            if para.waitForExistence(timeout: 10) { foto("\(4 + i)-\(onde)-app"); para.tap(); diz("\(onde): parou pelo app") } else { diz("\(onde): o app não mostrou Parar") ; XCTFail("sem Parar: " + onde) }
            sleep(2); XCTAssertFalse(acha(mola, "Teste do despertador").exists, "continua tocando: " + onde)
        }
        foto("7-fim")
    }
}
