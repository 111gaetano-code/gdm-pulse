import MapKit
import UIKit

/// O fundo do mapa: um desenho da região feito pelo Mapas da Apple. O trajeto não vai junto: a página desenha a linha por cima, dentro do app.
/// Para fazer o desenho, o iPhone pede à Apple as imagens daquela região. É a única coisa que sai do aparelho, e dá para desligar.
enum Mapa {
    /// x, y, lw e lh vêm na escala do mapa-múndi de 0 a 1. A resposta traz onde caíram dois cantos, para a linha encaixar no ponto.
    static func foto(_ a: [String: Any], _ fim: @escaping (Any?, String?) -> Void) {
        func n(_ k: String) -> Double { a[k] as? Double ?? 0 }
        let w = min(n("w"), 1000), h = min(n("h"), 1000)
        guard w >= 40, h >= 40, n("lw") > 0, n("lh") > 0 else { fim(nil, "medida inválida"); return }
        let m = MKMapSize.world, r = MKMapRect(x: n("x") * m.width, y: n("y") * m.height, width: n("lw") * m.width, height: n("lh") * m.height)
        let c = MKStandardMapConfiguration(elevationStyle: .flat, emphasisStyle: .muted)
        c.pointOfInterestFilter = .excludingAll
        let o = MKMapSnapshotter.Options()
        o.preferredConfiguration = c; o.mapRect = r; o.size = CGSize(width: w, height: h)
        let escuro = a["escuro"] as? Bool ?? true
        o.traitCollection = UITraitCollection { $0.userInterfaceStyle = escuro ? .dark : .light; $0.displayScale = min(3, max(1, n("esc"))) }
        let s = MKMapSnapshotter(options: o)
        s.start(with: .global(qos: .userInitiated)) { f, e in
            _ = s // o pedido vive até a resposta
            guard let f, let j = f.image.jpegData(compressionQuality: 0.86) else { fim(nil, e?.localizedDescription ?? "o mapa não veio"); return }
            let p = f.point(for: MKMapPoint(x: r.minX, y: r.minY).coordinate), q = f.point(for: MKMapPoint(x: r.maxX, y: r.maxY).coordinate)
            fim(Motor.json(["i": j.base64EncodedString(), "a": [p.x, p.y], "b": [q.x, q.y]]), nil)
        }
    }
}
