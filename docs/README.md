# Narratoon AI · Technical design

[Product requirements v3.2](Narratoon-AI-PRD.md) define the product scope. These nine documents describe proposed behavior and test criteria. See the [prototype instructions](../README.md) and [review log](IMPLEMENTATION-PLAN.md#review-log) for measured results and outstanding checks.

**Start with the [phase review workflow](IMPLEMENTATION-PLAN.md) and [Stitch design handoff](../design/README.md).** The [earlier walkthrough](UI-PROTOTYPE.html) documents the sample flow only. Its styling is retired. Design review runs alongside non-UI phases. The creator approves the relevant Stitch frames before each UI phase, starting with the library in 2.4.

| Document | Start here to answer |
| --- | --- |
| [Architecture](ARCHITECTURE.md) | Which processes run locally and where do their responsibilities end? |
| [Scene schema](SCENE-SCHEMA.md) | How do spoken phrases, captions and visual objects fit together? |
| [Rendering engine](RENDERING-ENGINE.md) | How does a measured clip become a validated 30 fps segment? |
| [Database schema](DATABASE-SCHEMA.md) | How are revisions, worker leases and approved files recovered? |
| [API specification](API-SPECIFICATION.md) | What can each screen submit, retrieve and retry? |
| [AI pipeline](AI-PIPELINE.md) | What is sent to Gemini and how does manual fallback work? |
| [UI and UX specification](UI-UX-SPECIFICATION.md) | Which controls, states and recovery actions belong on each screen? |
| [Implementation plan](IMPLEMENTATION-PLAN.md) | What should be built and demonstrated first? |
| [Testing plan](TESTING-PLAN.md) | How will the MVP and later extension be evaluated? |

For the first prototype, read the scene example and rendering arithmetic together. Implement the internet explainer before enabling remote providers. The initial MVP covers English, Hindi and Hinglish. Additional templates and sound effects follow in the personal V1 extension.
