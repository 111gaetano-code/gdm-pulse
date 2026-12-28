import CoreBluetooth
import Foundation

/// O Bluetooth. Conecta uma vez e não larga: quando a pulseira some, deixa um pedido de conexão aberto no iOS,
/// sem prazo, e o iPhone religa sozinho quando ela volta, mesmo com a tela apagada.
final class Radio: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    static let servico = CBUUID(string: "fd4b0001-cce1-4033-93ce-002d5875f58a")
    static let batimento = CBUUID(string: "180D")
    static let aparelho = CBUUID(string: "180A")
    static func canal(_ n: Int) -> CBUUID { CBUUID(string: "fd4b000\(n)-cce1-4033-93ce-002d5875f58a") }
    private static let chave = "pulseira"

    private let q: DispatchQueue
    private weak var motor: Motor?
    private var central: CBCentralManager?
    private var p: CBPeripheral?
    private var comando: CBCharacteristic?
    private var canais: [CBCharacteristic] = []
    private var hr: CBCharacteristic?
    private var escritas: [Int] = []
    private var inscricao: Int?
    private var faltam: Set<CBUUID> = []
    private var religar: Set<CBUUID> = []
    private var quer = false          // a pessoa quer a pulseira ligada
    private var pausa = false         // pareamento recusado: espera novo toque em Conectar
    private var quedas: [Date] = []
    private var ligadaEm = Date.distantPast
    private var procura = 0

    init(fila: DispatchQueue, motor: Motor) {
        q = fila
        self.motor = motor
        super.init()
    }

    private var conhecida: UUID? {
        get { UserDefaults.standard.string(forKey: Self.chave).flatMap(UUID.init(uuidString:)) }
        set { UserDefaults.standard.set(newValue?.uuidString, forKey: Self.chave) }
    }
    var temPulseira: Bool { conhecida != nil }

    /// Chamado na abertura do app, inclusive quando o iOS o abre sozinho em segundo plano.
    func inicio() { if temPulseira { quer = true; cria() } }

    private func cria() {
        if central != nil { return }
        central = CBCentralManager(delegate: self, queue: q, options: [
            CBCentralManagerOptionRestoreIdentifierKey: "gdm-pulse.central",
            CBCentralManagerOptionShowPowerAlertKey: true
        ])
    }

    func conecta() {
        quer = true; pausa = false; quedas = []
        if central == nil { cria(); motor?.radio("ir", "Ligando o Bluetooth"); return }
        tenta()
    }

    func esquece() {
        quer = false; conhecida = nil
        if let p { central?.cancelPeripheralConnection(p) }
        central?.stopScan(); limpa(); p = nil
        motor?.caiu("Pulseira esquecida")
    }

    /// Larga a conexão depois de um pareamento recusado, sem ficar repetindo o pedido na tela.
    func larga() { pausa = true; if let p { central?.cancelPeripheralConnection(p) } }

    func confere() { if quer, !pausa, let c = central, c.state == .poweredOn, p?.state != .connected, p?.state != .connecting { tenta() } }

    private func tenta() {
        guard quer, !pausa, let c = central else { return }
        guard c.state == .poweredOn else { estadoRuim(c.state); return }
        if let p, p.state == .connected { if comando == nil { p.discoverServices([Self.servico, Self.batimento, Self.aparelho]) }; return }
        if let id = conhecida, let x = c.retrievePeripherals(withIdentifiers: [id]).first { pega(x); return }
        if let x = c.retrieveConnectedPeripherals(withServices: [Self.servico]).first { pega(x); return }
        motor?.radio("ir", "Procurando a pulseira")
        c.stopScan(); procura += 1; let eu = procura
        c.scanForPeripherals(withServices: [Self.servico])
        q.asyncAfter(deadline: .now() + 8) { [weak self] in
            guard let self, self.procura == eu, self.p == nil, let c = self.central, c.state == .poweredOn, self.quer else { return }
            if let x = c.retrieveConnectedPeripherals(withServices: [Self.batimento]).first(where: { ($0.name ?? "").uppercased().hasPrefix("WHOOP") }) { self.pega(x); return }
            self.motor?.radio("ir", "Procurando a pulseira. Deixe perto do iPhone e feche o Bluefy e o app da WHOOP")
            c.stopScan(); c.scanForPeripherals(withServices: nil)
        }
    }

    private func pega(_ x: CBPeripheral) {
        central?.stopScan(); procura += 1
        if let velho = p, velho.identifier != x.identifier { central?.cancelPeripheralConnection(velho) }
        p = x; x.delegate = self
        if x.state == .connected { x.discoverServices([Self.servico, Self.batimento, Self.aparelho]) } else { central?.connect(x, options: nil) }
    }

    private func limpa() { comando = nil; canais = []; hr = nil; inscricao = nil; faltam = []; religar = []; let e = escritas; escritas = []; for id in e { motor?.enviado(id, "desconectada") } }

    private func estadoRuim(_ s: CBManagerState) {
        switch s {
        case .poweredOff: motor?.radio("al", "O Bluetooth do iPhone está desligado")
        case .unauthorized: motor?.radio("al", "Sem permissão. Em Ajustes, GDM Pulse, ligue Bluetooth")
        case .unsupported: motor?.radio("al", "Este aparelho não tem Bluetooth disponível")
        default: motor?.radio("ir", "Ligando o Bluetooth")
        }
    }

    // MARK: envio

    func envia(_ id: Int, _ d: Data) {
        guard let p, let comando, p.state == .connected else { motor?.enviado(id, "desconectada"); return }
        escritas.append(id)
        p.writeValue(d, for: comando, type: .withResponse)
    }

    /// Liga os canais. Os que voltaram "ligados" de uma sessão anterior são desligados e religados, senão ficam mudos.
    func inscreve(_ id: Int) {
        guard let p, !canais.isEmpty else { motor?.enviado(id, "sem canais"); return }
        inscricao = id; faltam = Set(canais.map(\.uuid)); religar = []
        for c in canais {
            if c.isNotifying { religar.insert(c.uuid); p.setNotifyValue(false, for: c) } else { p.setNotifyValue(true, for: c) }
        }
    }

    func batimentoPublico(_ liga: Bool) { if let p, let hr { p.setNotifyValue(liga, for: hr) } }

    // MARK: central

    func centralManager(_ c: CBCentralManager, willRestoreState d: [String: Any]) {
        guard let l = d[CBCentralManagerRestoredStatePeripheralsKey] as? [CBPeripheral], let x = l.first(where: { $0.identifier == conhecida }) ?? l.first else { return }
        motor?.anota("o iOS reabriu o app em segundo plano")
        p = x; x.delegate = self
    }

    func centralManagerDidUpdateState(_ c: CBCentralManager) {
        if c.state == .poweredOn {
            if let p, p.state == .connected { p.discoverServices([Self.servico, Self.batimento, Self.aparelho]) } else { tenta() }
        } else {
            if comando != nil { limpa(); motor?.caiu("Bluetooth desligado") }
            estadoRuim(c.state)
        }
    }

    func centralManager(_ c: CBCentralManager, didDiscover x: CBPeripheral, advertisementData a: [String: Any], rssi: NSNumber) {
        let nome = (a[CBAdvertisementDataLocalNameKey] as? String) ?? x.name ?? ""
        let serv = (a[CBAdvertisementDataServiceUUIDsKey] as? [CBUUID]) ?? []
        guard serv.contains(Self.servico) || nome.uppercased().hasPrefix("WHOOP") else { return }
        motor?.radio("ir", "Achei a pulseira, conectando")
        pega(x)
    }

    func centralManager(_ c: CBCentralManager, didConnect x: CBPeripheral) {
        ligadaEm = Date()
        x.discoverServices([Self.servico, Self.batimento, Self.aparelho])
    }

    func centralManager(_ c: CBCentralManager, didFailToConnect x: CBPeripheral, error: Error?) { depoisDeCair(error) }
    func centralManager(_ c: CBCentralManager, didDisconnectPeripheral x: CBPeripheral, error: Error?) { depoisDeCair(error) }

    private func depoisDeCair(_ e: Error?) {
        limpa()
        motor?.caiu(e == nil ? "" : "Desconectou: \(e!.localizedDescription)")
        guard quer, !pausa, let c = central, c.state == .poweredOn else { return }
        // Sem prazo: o iOS guarda este pedido e acorda o app quando a pulseira aparecer.
        let curta = Date().timeIntervalSince(ligadaEm) < 8
        quedas = curta ? quedas.filter { Date().timeIntervalSince($0) < 300 } + [Date()] : []
        if quedas.count < 4 { if let p { c.connect(p, options: nil) } else { tenta() }; return }
        motor?.radio("ir", "Caindo logo depois de conectar. Tento de novo em 1 minuto")
        q.asyncAfter(deadline: .now() + 60) { [weak self] in self?.confere() }
    }

    // MARK: periférico

    func peripheral(_ x: CBPeripheral, didDiscoverServices e: Error?) {
        guard let s = x.services, s.contains(where: { $0.uuid == Self.servico }) else {
            motor?.radio("al", "Conectou, mas não achei o canal da pulseira" + (e.map { ": \($0.localizedDescription)" } ?? "")); return
        }
        for i in s { x.discoverCharacteristics(nil, for: i) }
    }

    func peripheral(_ x: CBPeripheral, didModifyServices s: [CBService]) { x.discoverServices([Self.servico, Self.batimento, Self.aparelho]) }

    func peripheral(_ x: CBPeripheral, didDiscoverCharacteristicsFor s: CBService, error: Error?) {
        let l = s.characteristics ?? []
        if s.uuid == Self.aparelho { for c in l where ["2A24", "2A26", "2A27"].contains(c.uuid.uuidString) { x.readValue(for: c) } }
        if s.uuid == Self.batimento { hr = l.first { $0.uuid == CBUUID(string: "2A37") } }
        if s.uuid == Self.servico {
            comando = l.first { $0.uuid == Self.canal(2) }
            canais = l.filter { [Self.canal(3), Self.canal(4), Self.canal(5), Self.canal(7)].contains($0.uuid) }
            guard comando != nil, !canais.isEmpty else { motor?.radio("al", "A pulseira não mostrou os canais de dados"); return }
            conhecida = x.identifier
            motor?.pronta()
        }
    }

    func peripheral(_ x: CBPeripheral, didWriteValueFor c: CBCharacteristic, error: Error?) {
        guard c.uuid == Self.canal(2), !escritas.isEmpty else { return }
        motor?.enviado(escritas.removeFirst(), error?.localizedDescription)
    }

    func peripheral(_ x: CBPeripheral, didUpdateNotificationStateFor c: CBCharacteristic, error: Error?) {
        guard let id = inscricao, faltam.contains(c.uuid) else { return }
        if let error, c.uuid != Self.canal(7) { inscricao = nil; motor?.enviado(id, error.localizedDescription); return }
        if religar.contains(c.uuid), !c.isNotifying { religar.remove(c.uuid); x.setNotifyValue(true, for: c); return }
        faltam.remove(c.uuid)
        if faltam.isEmpty { inscricao = nil; motor?.enviado(id, nil) }
    }

    func peripheral(_ x: CBPeripheral, didUpdateValueFor c: CBCharacteristic, error: Error?) {
        guard error == nil, let v = c.value else { return }
        let u = c.uuid
        for n in [5, 4, 3, 7] where u == Self.canal(n) { motor?.dados("\(n)", v); return }
        if u == CBUUID(string: "2A37") { motor?.batimento(v); return }
        if ["2A24", "2A26", "2A27"].contains(u.uuidString) { motor?.info(u.uuidString, String(data: v, encoding: .utf8) ?? "") }
    }
}
