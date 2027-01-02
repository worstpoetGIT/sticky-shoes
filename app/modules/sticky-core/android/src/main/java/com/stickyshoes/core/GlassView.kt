package com.stickyshoes.core

import android.content.Context
import android.graphics.Canvas
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/** The glass under the dock */
class GlassView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val glass = Glass(this)

  init {
    setWillNotDraw(false)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    glass.attached()
  }

  override fun onDetachedFromWindow() {
    glass.detached()
    super.onDetachedFromWindow()
  }

  override fun onDraw(canvas: Canvas) = glass.draw(canvas)
}
