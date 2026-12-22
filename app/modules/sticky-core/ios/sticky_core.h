#pragma once

// See core/src/ffi.rs
char *_Nonnull sticky_call(const char *_Nonnull request);
void sticky_free(char *_Nonnull text);
