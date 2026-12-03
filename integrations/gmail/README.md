# Optional Gmail feedback relay

The current live site's email link opens a visitor's mail client. This experiment adds a direct submission button only when the same-origin feedback API reports that it is configured. The original email and device draft controls remain available. Client-side draft saves never trigger the relay.

For an owner-authorized preview, install Code.gs in an Apps Script project owned by the feedback recipient. Create a long random secret in Script Properties under FEEDBACK_SECRET. Deploy the project as a web app executing as the owner. Server-to-server requests must be able to reach the web app without an interactive login. Configure FEEDBACK_SCRIPT_URL with its published /exec address and FEEDBACK_SECRET as a Pages secret. Keep secrets out of the repository. The recipient is fixed in Code.gs. This repository has no active account bindings or credentials for that configuration.

The visitor's report travels through the same-origin Pages Function to the owner's Apps Script. Only report ID, category and text are forwarded. The script sends plain text to the owner. It limits successful submissions to 20 per rolling hour, enforces a five-second global interval and checks the remaining Google mail quota. The last hour's successful IDs support retry suppression. Mail delivery and receipt persistence are separate operations; failure after sending and before recording an ID can produce a duplicate. Quota exhaustion, service outages or sustained spam can delay legitimate reports.

The owner controls Gmail retention and deletion. The script stores only ID/time pairs for retry and throttling and prunes these on subsequent successful messages. No visitor mailbox, coordinates, calculator inputs or browser profile are attached. Google and Cloudflare have their own service logs and policies.

The local integration test executes the relay and the Apps Script with a simulated mailbox. To verify delivery on a configured preview, submit one test message, record its report ID and confirm receipt of that exact ID in Gmail. No account was configured and no email was sent as part of the local test.
