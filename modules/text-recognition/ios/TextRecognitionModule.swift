// NON COMPILÉ NI TESTÉ : aucun Mac disponible (arbitrage A1).
import ExpoModulesCore
import UIKit
import Vision

public class TextRecognitionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TextRecognition")

    AsyncFunction("recognize") { (uri: URL) -> [[String: Any]] in
      guard let image = UIImage(contentsOfFile: uri.path), let cgImage = image.cgImage else {
        throw UnreadableImageException()
      }
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.recognitionLanguages = ["fr-FR", "en-US"]
      // Les couvertures passent par expo-image-manipulator, qui redresse les pixels.
      try VNImageRequestHandler(cgImage: cgImage).perform([request])

      let width = CGFloat(cgImage.width)
      let height = CGFloat(cgImage.height)
      return (request.results ?? []).compactMap { observation in
        guard let text = observation.topCandidates(1).first?.string else { return nil }
        let box = observation.boundingBox  // normalisé, origine en bas à gauche
        return [
          "text": text,
          "box": [
            "x": box.minX * width, "y": (1 - box.maxY) * height,
            "width": box.width * width, "height": box.height * height,
          ],
        ]
      }
    }

    AsyncFunction("scanBarcodes") { (uri: URL) -> [String] in
      guard let image = UIImage(contentsOfFile: uri.path), let cgImage = image.cgImage else {
        throw UnreadableImageException()
      }
      let request = VNDetectBarcodesRequest()
      request.symbologies = [.ean13]
      try VNImageRequestHandler(cgImage: cgImage).perform([request])
      return (request.results ?? []).compactMap { $0.payloadStringValue }
    }
  }
}

internal final class UnreadableImageException: Exception {
  override var reason: String { "Image illisible" }
}
