import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import React from 'react'
import ReactDOM from 'react-dom'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const bundle = readFileSync(new URL('../dist/client.js', import.meta.url), 'utf8')

function loadClientBundle(reactModule, reactDomModule) {
  const modules = new Map([['react', reactModule], ['react-dom', reactDomModule]])
  const requested = new Set()
  const slots = new Map()
  let openedBundle = null
  const window = {
    addEventListener() {},
    __ModuleLoader__: {
      load({ id, factory }) {
        assert.equal(id, pkg.name)
        const client = factory(name => {
          assert.ok(modules.has(name), `Unexpected external module: ${name}`)
          requested.add(name)
          return modules.get(name)
        })
        assert.deepEqual(client.inject, ['slots'])
        client.apply({
          get(service) {
            if (service === 'pluginNavigation') {
              return { openBundle: name => { openedBundle = name } }
            }
            return undefined
          },
          slots: {
            inject: (_, register) => register(),
            register: (desc, component) => slots.set(desc.name, { desc, component }),
          },
        })
      },
    },
  }
  new Function('window', bundle)(window)
  return { requested, slots, getOpenedBundle: () => openedBundle }
}

test('DSH manifest declares valid client row dependencies and 0.2.x + 0.3.x engine range (#32)', () => {
  assert.deepEqual(pkg.dsh.client.inject, [
    '@deepseek-ai/dsh-client-ui-renderer',
    '@deepseek-ai/dsh-client-ui-layout',
    '@deepseek-ai/dsh-client-ui-sidebar',
  ])
  assert.equal(
    pkg.engines.dsh,
    '>=0.2.1-rc.5 <0.2.2-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-rc.1 <0.4.0-0',
  )
})

test('DSH client bundle externalizes both react and react-dom for React 18 (0.2.x) and React 19 (0.3.x) hosts (#32)', () => {
  assert.equal(bundle.includes('ReactCurrentBatchConfig'), false)
  assert.equal(bundle.includes('__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED'), false)

  // DSH 0.2.2-rc.5 host (React 18 + ReactDOM 18)
  const v02 = loadClientBundle(React, ReactDOM)
  assert.deepEqual(v02.requested, new Set(['react', 'react-dom']))

  // DSH 0.3.0-rc.1 host (React 19 removes React 18 secret internals)
  const react19Like = { ...React }
  delete react19Like.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED
  const v03 = loadClientBundle(react19Like, ReactDOM)
  assert.deepEqual(v03.requested, new Set(['react', 'react-dom']))

  const sidebar = v03.slots.get('sidebar.panellist')
  assert.equal(sidebar.desc.label(), '公众号成稿台')
  assert.equal(sidebar.component({}).type, 'img')

  const main = v03.slots.get('main')
  assert.equal(main.desc.key, sidebar.desc.id)
  const element = main.component({})
  assert.ok(React.isValidElement(element))
  assert.equal(element.props.onOpenPlugin(), true)
  assert.equal(v03.getOpenedBundle(), pkg.name)
})
