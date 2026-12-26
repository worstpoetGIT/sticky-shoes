# The binary is built outside (cargo build --release) on the same kind of machine: arm64, Debian 13
FROM debian:trixie-slim
# To know that Google is Google
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
RUN useradd --system --uid 10001 app && mkdir /data && chown app /data
COPY --chmod=755 stickyshoes-server /usr/local/bin/
USER app
CMD ["stickyshoes-server"]
