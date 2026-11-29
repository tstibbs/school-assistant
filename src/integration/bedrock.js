import {BedrockRuntimeClient, ConverseCommand} from '@aws-sdk/client-bedrock-runtime'

import {config, isExtractionTestMode} from '../config.js'

const MAX_TOKENS = 4000

const client = new BedrockRuntimeClient()

const stubResponses = {
	events: JSON.stringify([
		{
			start_date: '10-06',
			end_date: '10-07',
			event: 'Stub Event - This is a stubbed response in test mode'
		}
	]),
	query: 'This is a stubbed query response in test mode.'
}

export async function extractEventsFromText(extractorConfig, fileText) {
	if (isExtractionTestMode()) {
		console.log('[BEDROCK STUB MODE] extractEventsFromText returning stub response')
		return stubResponses.events
	}
	const {prompt, modelId} = extractorConfig
	const conversation = [
		{
			role: 'user',
			content: [
				{
					text: fileText
				},
				{
					text: prompt
				}
			]
		}
	]
	const outputText = await makeRequest(modelId, conversation)
	try {
		// check that it's valid json, but then return the string so it can be easily written back to S3
		JSON.parse(outputText)
		return outputText
	} catch (e) {
		console.error(e)
		console.error(`Response: '${outputText}'`)
		throw e
	}
}

export async function extractEventsFromPdf(extractorConfig, fileBody) {
	if (isExtractionTestMode()) {
		console.log('[BEDROCK STUB MODE] extractEventsFromPdf returning stub response')
		return stubResponses.events
	}
	const {prompt, modelId} = extractorConfig
	const conversation = [
		{
			role: 'user',
			content: [
				{
					document: {
						name: 'target_document',
						format: 'pdf',
						source: {
							bytes: fileBody
						}
					}
				},
				{
					text: prompt
				}
			]
		}
	]
	const outputText = await makeRequest(modelId, conversation)
	try {
		// check that it's valid json, but then return the string so it can be easily written back to S3
		JSON.parse(outputText)
		return outputText
	} catch (e) {
		console.error(e)
		console.error(`Response: '${outputText}'`)
		throw e
	}
}

export async function query(prompt) {
	if (isExtractionTestMode()) {
		console.log('[BEDROCK STUB MODE] query returning stub response')
		return stubResponses.query
	}
	const conversation = [
		{
			role: 'user',
			content: [
				{
					text: prompt
				}
			]
		}
	]
	return await makeRequest(config.query.modelId, conversation)
}

async function makeRequest(modelId, conversation) {
	const command = new ConverseCommand({
		modelId: modelId,
		messages: conversation,
		inferenceConfig: {
			maxTokens: MAX_TOKENS
		}
	})

	const response = await client.send(command)
	console.log(
		`Token usage: input=${response?.usage?.inputTokens}, output=${response?.usage?.outputTokens}, total=${response?.usage?.totalTokens}`
	)
	const outputText = response.output.message.content[0].text
	return outputText
}
