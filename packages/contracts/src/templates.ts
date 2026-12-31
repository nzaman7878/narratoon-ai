import type {Scene} from './scene.js';

type Rule = {
  version:string;
  slots:readonly string[];
  required:readonly string[];
  animations:readonly Scene['animations'][number]['type'][];
  labelLimit:number;
};
const common = ['reveal','emphasis'] as const;
export const templateRules: Record<Scene['template'], Rule> = {
  hook: {version:'1.1', slots:['hero','badge'],required:['hero'],animations:common,labelLimit:48},
  labeled_diagram: {version:'1.1', slots:['center','top','left','right','bottom'],required:['center'],
    animations:[...common,'connect'],labelLimit:48},
  process_flow: {version:'1.1',slots:['left','center','right','path'],required:['left','right'],
    animations:[...common,'connect','move_along_path'],labelLimit:48},
  takeaway: {version:'1.1',slots:['hero','summary'],required:['hero'],animations:common,labelLimit:48},
};
