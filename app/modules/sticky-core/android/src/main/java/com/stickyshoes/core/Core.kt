package com.stickyshoes.core

/** The Rust core, see core/src/ffi.rs: JSON in, JSON out */
object Core {
  init {
    System.loadLibrary("stickyshoes_core")
  }

  @JvmStatic
  external fun call(request: String): String
}
