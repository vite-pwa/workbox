/* eslint-disable no-restricted-globals,no-console */
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { clientsClaim } from '@vite-pwa/workbox-swkit/core'
import { cleanupOutdatedCaches, precacheAndRoute } from '@vite-pwa/workbox-swkit/precaching'
import { circularDepMessage1, func1 } from './circular-dep-1.js'
import { circularDepMessage2, func2 } from './circular-dep-2.js'
import { hello, sayHello } from './sw-helper.js'

console.log(hello)
console.log(sayHello('from SW'))
console.log(circularDepMessage1, typeof func1)
console.log(circularDepMessage2, typeof func2)

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)
