/**
 * Feeds Rolldown's build hooks into the terminal progress reporter. Module
 * counts are available as the graph is parsed; Rolldown does not expose the
 * total module count before the graph is complete, so the transform phase uses
 * an indeterminate bar.
 */
export function createProgressPlugin(reporter) {
  let modules = 0

  return {
    name: 'web-build-progress',
    buildStart() {
      modules = 0
      reporter.setModules(0)
      reporter.setPhase('transforming')
    },
    moduleParsed() {
      modules++
      reporter.setModules(modules)
    },
    renderStart() {
      reporter.setPhase('rendering', 0.8)
    },
    generateBundle() {
      reporter.setPhase('writing', 0.95)
    },
    writeBundle() {
      reporter.setPhase('finishing', 1)
    },
  }
}
