// The general engine's public interface in one module (built as dist/canon-kernel.mjs): the kernel (entries in,
// state and answers out) and the reasoning steps (prepare a model request, accept its answer). See
// docs/GENERAL_ENGINE_DESIGN_ZH.md. Semantic versioning by API_VERSION; nothing else in src/core is public.
export * from './kernel';
export { prompts, type Prompt, type PromptOptions, type PromptPart, type JudgePromptWords, type IdentifyPromptWords, read, foresee, deliberate, choose, speak, judge, fill, identify, touch, type SpeakInput, type SpeakResult, type TouchInput, type TouchResult, type FillInput, type FillResult, type IdentifyInput, type IdentifyResult, type ChooseInput, type ChooseOption, type ChooseResult, type Offer, type DrawOption, type DrawStanding, type DrawLayer, type Drawn, type JudgeInput, type JudgeResult, type DeliberateInput, type DeliberateResult, type Mind, type RulingCore, type Contradiction, type Broken, type ForeseeInput, type ForeseeResult, type Message, type ReadInput, type ReadResult, type Step } from './reasoning';
export { arrange, type ArrangeInput, type Commitment, type Stretch, type Whereabouts } from './arranging';
