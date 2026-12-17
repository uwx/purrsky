# onnxruntime-react-native 1.24.3: Gradle 9 compatibility

`android/build.gradle` compares React Native versions with
`org.gradle.util.VersionNumber`, which Gradle 9 removed from the public API.
Gradle then fails while configuring the project:

```
A problem occurred evaluating project ':onnxruntime-react-native'.
> Could not get unknown property 'VersionNumber' for object of type
  org.gradle.api.internal.artifacts.dsl.dependencies.DefaultDependencyHandler.
```

The file already computes `REACT_NATIVE_MINOR_VERSION` from the installed
React Native package, so the patch uses that instead of parsing the version
again. Drop this patch once onnxruntime-react-native ships a Gradle 9
compatible build script.
