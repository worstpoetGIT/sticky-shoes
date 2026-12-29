package com.stickyshoes.core

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.util.Base64
import java.io.ByteArrayOutputStream
import kotlin.math.max
import kotlin.math.roundToInt

/** A photo of any kind the phone can read, made small and upright. It is drawn anew, so the place and the time it was taken are gone. */
object Smaller {
  fun jpeg(context: Context, address: String, longest: Double): String {
    val from = Uri.parse(address)
    val part = { wide: Int, high: Int -> minOf(1.0, longest / max(wide, high)) }
    val small: Bitmap = if (Build.VERSION.SDK_INT >= 28) {
      ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, from)) { decoder, about, _ ->
        val by = part(about.size.width, about.size.height)
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        decoder.setTargetSize(max(1, (about.size.width * by).roundToInt()), max(1, (about.size.height * by).roundToInt()))
      }
    } else {
      val whole = requireNotNull(context.contentResolver.openInputStream(from)?.use { BitmapFactory.decodeStream(it) }) { "That photo cannot be read." }
      val by = part(whole.width, whole.height)
      Bitmap.createScaledBitmap(whole, max(1, (whole.width * by).roundToInt()), max(1, (whole.height * by).roundToInt()), true)
    }
    val out = ByteArrayOutputStream()
    small.compress(Bitmap.CompressFormat.JPEG, 75, out)
    return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
  }
}
