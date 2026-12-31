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
        for n in 1...3 where !sim.exists && !som.exists {
            let c = app.webViews.switches.matching(NSPredicate(format: "label BEGINSWITH %@", "Tocar no iPhone")).firstMatch
            diz("tentativa \(n), chave de verdade: \(c.exists)")
            XCTAssert(c.waitForExistence(timeout: 60), "não achei a chave") // a área dela inclui o texto; a bolinha fica na ponta direita
            if n == 2 { app.webViews.staticTexts["Tocar no iPhone"].firstMatch.tap() } else { c.coordinate(withNormalizedOffset: CGVector(dx: n == 1 ? 0.93 : 0.3, dy: 0.5)).tap() }
            _ = sim.waitForExistence(timeout: 8); foto("2-pedido-\(n)"); arvore(mola, "2-mola-\(n)")
        }
        XCTAssert(sim.exists, "o iPhone não perguntou"); sim.tap(); sleep(4); foto("3-ligado"); arvore(app, "3-app")
        // tela bloqueada, app aberto e tela de início: o som é do iPhone nos três; aqui se vê o que aparece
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
