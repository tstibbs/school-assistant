import dotenv from 'dotenv'

//set EXTRACTION_TEST_MODE=true in .dotenv to prevent making live changes or calling bedrock. Only effective when running locally

dotenv.config()

const {BUCKET_NAME} = process.env

const {handler} = await import('../src/extractor-orchestrator.js')

async function run(inputId) {
	if (inputId == undefined || inputId.length == 0) {
		console.log('Usage: node tools/run-extractor-orchestrator <inputId>')
	}
	await handler(
		{
			Records: [
				{
					s3: {
						bucket: {
							name: BUCKET_NAME
						},
						object: {
							key: `${inputId}/input.pdf`
						}
					}
				}
			]
		},
		{
			awsRequestId: 'dummy-request-id'
		}
	)
}

await run(process.argv[2]) //pass a school name as the first argument
