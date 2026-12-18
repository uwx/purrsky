# onnxruntime-react-native 1.24.3: Gradle 9 and React Native 0.88 compatibility

## `android/build.gradle`

The file compares React Native versions with `org.gradle.util.VersionNumber`,
which Gradle 9 removed from the public API. Gradle then fails while configuring
the project:

```
A problem occurred evaluating project ':onnxruntime-react-native'.
> Could not get unknown property 'VersionNumber' for object of type
  org.gradle.api.internal.artifacts.dsl.dependencies.DefaultDependencyHandler.
```

The file already computes `REACT_NATIVE_MINOR_VERSION` from the installed
React Native package, so the patch uses that instead of parsing the version
again.

## `ios/OnnxruntimeModule.mm`

The module reaches the JSI runtime through `RCTCxxBridge`, which React Native
0.87 removed. RN 0.88 fails to compile it:

```
OnnxruntimeModule.mm:30:5: error: unknown type name 'RCTCxxBridge'; did you mean 'RCTBridge'?
```

The patch turns the module into a TurboModule (`getTurboModule:`) and installs
the JSI bindings through `RCTTurboModuleWithJSIBindings`, the supported route
(the same one react-native-executorch uses). `getTurboModule:` returns the
legacy interop wrapper (`ObjCInteropTurboModule`) so the `install()` method
exported with the RCT macros still exists, and `install()` now just reports
whether the bindings were installed: the TurboModule manager installs them when
the module is first required.

Drop these hunks once onnxruntime-react-native ships a Gradle 9 and RN 0.88
compatible release.
