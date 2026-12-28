package com.stickyshoes.core

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import java.io.File

/** Puts a picture or a video of ours into the photos. Android asks nobody for that: an app may add, but not look. */
object Photos {
  fun keep(context: Context, address: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) throw IllegalStateException("This Android is too old for it. Use Share instead.")
    val file = File(requireNotNull(Uri.parse(address).path))
    val video = file.extension == "mp4"
    val about = ContentValues().apply {
      put(MediaStore.MediaColumns.DISPLAY_NAME, "${file.nameWithoutExtension}-${System.currentTimeMillis() / 1000}.${file.extension}")
      put(MediaStore.MediaColumns.MIME_TYPE, if (video) "video/mp4" else "image/png")
      put(MediaStore.MediaColumns.RELATIVE_PATH, "${if (video) Environment.DIRECTORY_MOVIES else Environment.DIRECTORY_PICTURES}/Sticky Shoes")
      put(MediaStore.MediaColumns.IS_PENDING, 1)
    }
    val into = if (video) MediaStore.Video.Media.EXTERNAL_CONTENT_URI else MediaStore.Images.Media.EXTERNAL_CONTENT_URI
    val place = requireNotNull(context.contentResolver.insert(into, about)) { "There is no room for it on this phone." }
    try {
      requireNotNull(context.contentResolver.openOutputStream(place)).use { out -> file.inputStream().use { it.copyTo(out) } }
      context.contentResolver.update(place, ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }, null, null)
    } catch (error: Exception) {
      context.contentResolver.delete(place, null, null)
      throw error
    }
  }
}
