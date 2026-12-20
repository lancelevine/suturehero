import { expect, test } from 'vitest';
import { flowPipelineDepth } from './flowPipeline';

test('two flow requests per camera by default; ?flowDepth=1 restores one at a time', () => {
  expect(flowPipelineDepth('')).toBe(2);
  expect(flowPipelineDepth('?flowDepth=1')).toBe(1);
  expect(flowPipelineDepth('?flowDepth=9')).toBe(3);
  expect(flowPipelineDepth('?flowDepth=abc')).toBe(2);
});
