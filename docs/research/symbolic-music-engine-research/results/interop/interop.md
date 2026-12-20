# Interoperability probe

Same engine code, same deterministic pieces. WebAssembly module size: 243196 bytes (release, LTO, no wasm-opt).

Native (x86-64, release):
```
{"segments":10,"claims":586,"ms":10.3}
{"segments":40,"claims":2314,"ms":53.4}
```

WebAssembly in Node v22.24.0 (first call includes compilation):
```
{"segments":10,"claims":586,"ms":24.1}
{"segments":40,"claims":2314,"ms":75.9}
```
