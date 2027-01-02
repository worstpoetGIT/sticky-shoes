package com.stickyshoes.core

import android.content.Context
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.VibrationEffect.Composition
import android.os.Vibrator

/**
 * What a finger feels on the dock, as on the iPhone: a knock on an icon, a brush between two, a drop on letting go.
 * Plain vibration is one long hum on Android, so these are the short clicks of the phone itself as far as it has them.
 */
object Touch {
  private class Feeling(val primitive: Int, val scale: Float, val ready: Int, val millis: Long, val strength: Int)

  private val feelings = mapOf(
    "knock" to Feeling(Composition.PRIMITIVE_CLICK, 0.6f, VibrationEffect.EFFECT_CLICK, 12, 110),
    "brush" to Feeling(Composition.PRIMITIVE_TICK, 0.4f, VibrationEffect.EFFECT_TICK, 8, 60),
    "drop" to Feeling(Composition.PRIMITIVE_CLICK, 1f, VibrationEffect.EFFECT_HEAVY_CLICK, 20, 160),
  )

  fun play(context: Context, name: String) {
    val feeling = feelings[name] ?: return
    @Suppress("DEPRECATION")
    val motor = context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
    if (!motor.hasVibrator()) return
    val effect = when {
      Build.VERSION.SDK_INT >= 30 && motor.areAllPrimitivesSupported(feeling.primitive) ->
        VibrationEffect.startComposition().addPrimitive(feeling.primitive, feeling.scale).compose()
      Build.VERSION.SDK_INT >= 29 -> VibrationEffect.createPredefined(feeling.ready)
      else -> VibrationEffect.createOneShot(feeling.millis, if (motor.hasAmplitudeControl()) feeling.strength else VibrationEffect.DEFAULT_AMPLITUDE)
    }
    // As a touch, so that someone who switched touch vibration off on the phone feels nothing
    if (Build.VERSION.SDK_INT >= 33) motor.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_TOUCH)) else motor.vibrate(effect)
  }
}
