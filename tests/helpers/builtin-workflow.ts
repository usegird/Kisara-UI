import { builtinTemplateSection, loadBuiltinWorkflow } from '@/graph/builtin-workflows';
import { parseWorkflow } from '@/graph/normalize';
import type { Workflow } from '@/graph/types';

export async function loadBuiltin(name: string): Promise<Workflow> {
  const entry = builtinTemplateSection().templates.find((item) => item.name === name);
  if (!entry) throw new Error(`no builtin ${name}`);
  const loading = loadBuiltinWorkflow(entry);
  if (!loading) throw new Error('not builtin');
  return parseWorkflow(await loading);
}
