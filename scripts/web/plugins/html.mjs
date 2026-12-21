import fs from 'node:fs'
import path from 'node:path'

export function createHtmlPlugin({projectRoot}) {
  const indexHtmlPath = path.join(projectRoot, 'public/index.html')

  return {
    name: 'web-html',
    buildStart() {
      this.addWatchFile(indexHtmlPath)
    },
    generateBundle(_options, bundle) {
      let html = fs.readFileSync(indexHtmlPath, 'utf8')
      const outputs = Object.values(bundle)
      const cssAsset = outputs.find(
        output =>
          output.type === 'asset' &&
          /^_expo\/static\/css\/app-[^/]+\.css$/.test(output.fileName),
      )
      const entryChunk = outputs.find(
        output => output.type === 'chunk' && output.isEntry,
      )
      if (!entryChunk) {
        throw new Error('web-html: no entry chunk found in bundle')
      }

      if (cssAsset) {
        const link = `<link rel="stylesheet" href="/static/${cssAsset.fileName}">`
        if (!html.includes('</head>')) {
          throw new Error('web-html: public/index.html is missing </head>')
        }
        html = html.replace('</head>', `    ${link}\n  </head>`)
      }
      if (!html.includes('</body>')) {
        throw new Error('web-html: public/index.html is missing </body>')
      }
      html = html.replace(
        '</body>',
        `    <script type="module" src="/static/${entryChunk.fileName}"></script>\n  </body>`,
      )
      this.emitFile({type: 'asset', fileName: 'index.html', source: html})
    },
  }
}
