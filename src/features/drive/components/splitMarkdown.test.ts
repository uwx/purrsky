import markdownit from 'markdown-it'

import {splitMarkdown} from './splitMarkdown'

const markdown = markdownit({html: false, linkify: true, breaks: true})

const render = (text: string) => splitMarkdown(markdown.render(text))

describe('splitMarkdown', () => {
  it('finds a fenced block between prose', () => {
    const parts = render('before\n\n```js\nconst a = 1\n```\n\nafter')
    expect(parts.map(p => p.type)).toEqual(['prose', 'code', 'prose'])
    const code = parts[1]
    expect(code.type === 'code' && code.code).toBe('const a = 1')
    expect(code.type === 'code' && code.language).toBe('js')
  })

  it('keeps prose as prose when there is no fence', () => {
    const parts = render('just a *paragraph*')
    expect(parts).toHaveLength(1)
    expect(parts[0].type).toBe('prose')
  })

  it('handles a document that is only a fence', () => {
    const parts = render('```\nplain\n```')
    expect(parts).toHaveLength(1)
    expect(parts[0]).toMatchObject({type: 'code', code: 'plain'})
  })

  it('labels an unlabelled fence as text', () => {
    const parts = render('```\nx\n```')
    expect(parts[0]).toMatchObject({type: 'code', language: 'text'})
  })

  it('does not treat inline code as a block', () => {
    const parts = render('use `inline` here')
    expect(parts.every(p => p.type === 'prose')).toBe(true)
  })

  it('finds several fences in order', () => {
    const parts = render('a\n\n```js\n1\n```\n\nb\n\n```py\n2\n```')
    const code = parts.filter(p => p.type === 'code')
    expect(code).toHaveLength(2)
    expect(code.map(p => p.type === 'code' && p.language)).toEqual(['js', 'py'])
  })

  it('decodes HTML entities left by the renderer', () => {
    const parts = render('```html\n<a> & <b>\n```')
    const code = parts[0]
    expect(code.type === 'code' && code.code).toBe('<a> & <b>')
  })

  it('never leaves a fence inside prose', () => {
    const parts = render('x\n\n```js\nconst a = 1\n```\n\ny')
    for (const part of parts) {
      if (part.type === 'prose') expect(part.html).not.toContain('<pre>')
    }
  })
})
