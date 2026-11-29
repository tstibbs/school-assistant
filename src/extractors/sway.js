import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

import {FileContent} from './file-content.js'

export async function fetchContent(extractorConfig, data) {
	const targetPageUrl = data.parseJson()
	console.log(targetPageUrl)
	let browser = null

	try {
		chromium.setGraphicsMode = false

		// Launch Chromium with essential memory-saving flags
		browser = await playwright.launch({
			args: [
				...chromium.args,
				'--no-sandbox',
				'--disable-setuid-sandbox',
				'--disable-dev-shm-usage', // Memory fix: Use /tmp instead of restricted /dev/shm
				'--disable-gpu',
				'--single-process', // Memory fix: Prevent multiple renderer processes from spawning
				'--no-zygote',
				'--disable-accelerated-2d-canvas'
			],
			defaultViewport: chromium.defaultViewport,
			executablePath: await chromium.executablePath(),
			headless: true
		})

		const context = await browser.newContext({
			userAgent:
				'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36'
		})

		const page = await context.newPage()

		// Forward JavaScript console logs from the Chromium page to the extractor logs
		page.on('console', message => {
			console.log(`[chromium:${message.type()}] ${message.text()}`)
		})

		// Forward uncaught page exceptions as well
		page.on('pageerror', error => {
			console.error(`[chromium:pageerror] ${error.stack || error.message}`)
		})

		page.setDefaultTimeout(90000)

		// Block non-essential heavy resources (images, fonts, stylesheets, media) to keep memory low
		await page.route('**/*', route => {
			const resourceType = route.request().resourceType()
			if (['image', 'media', 'font', 'stylesheet'].includes(resourceType)) {
				return route.abort()
			}
			return route.continue()
		})

		// Set up network response listener with explicit 25s timeout
		const responsePromise = page.waitForResponse(
			response => new RegExp(`/s/[^/]+/get`).test(response.url()) && response.status() === 200,
			{timeout: 90000}
		)

		// Navigate to page
		await page.goto(targetPageUrl, {waitUntil: 'domcontentloaded', timeout: 90000})

		// Await API response
		const targetResponse = await responsePromise // don't collapse into the line below
		const data = await targetResponse.json()

		return FileContent.toJsonStringContent(data)
	} finally {
		if (browser) {
			await browser.close()
		}
	}
}
