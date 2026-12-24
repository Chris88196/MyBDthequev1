package expo.modules.textrecognition

import android.net.Uri
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TextRecognitionModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TextRecognition")

    AsyncFunction("recognize") { uri: String, promise: Promise ->
      val image = loadImage(uri)
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      recognizer.process(image)
        .addOnSuccessListener { result ->
          promise.resolve(result.textBlocks.mapNotNull { block ->
            val box = block.boundingBox ?: return@mapNotNull null
            mapOf(
              "text" to block.text,
              "box" to mapOf(
                "x" to box.left, "y" to box.top, "width" to box.width(), "height" to box.height()
              )
            )
          })
        }
        .addOnFailureListener { error ->
          promise.reject(CodedException("ERR_OCR", "Reconnaissance impossible : ${error.message}", error))
        }
        .addOnCompleteListener { recognizer.close() }
    }

    AsyncFunction("scanBarcodes") { uri: String, promise: Promise ->
      val image = loadImage(uri)
      val scanner = BarcodeScanning.getClient(
        BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_EAN_13).build()
      )
      scanner.process(image)
        .addOnSuccessListener { codes -> promise.resolve(codes.mapNotNull { it.rawValue }) }
        .addOnFailureListener { error ->
          promise.reject(CodedException("ERR_BARCODE", "Lecture du code-barres impossible : ${error.message}", error))
        }
        .addOnCompleteListener { scanner.close() }
    }
  }

  private fun loadImage(uri: String): InputImage {
    val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
    return try {
      InputImage.fromFilePath(context, Uri.parse(uri))
    } catch (error: Exception) {
      throw CodedException("ERR_OCR_IMAGE", "Image illisible : ${error.message}", error)
    }
  }
}
