import { publicDefinitions, publicConverterDefinitions } from './public/index.mjs';
import { converterSections, conversionDirectoryRoute } from './conversion-directory.mjs';
import { FIELD_DIRECTORY } from './field-directory.mjs';
import { createFieldToolIndex } from './field-tool-index.mjs';
import { fieldRoute } from './field-route.mjs';

// Independent workspaces have one public page. Actions inside a workspace have none.
export const workspaceRoutes = Object.freeze([
  '/', '/about/', '/converters/', '/currency/', '/builder/', '/scientific/', '/fields/',
  '/measure/', '/measure/photo/', '/measure/ar/', '/measure/speed/',
]);
export function indexablePublicRoutes() {
  const fields = createFieldToolIndex(publicDefinitions);
  return [
    ...workspaceRoutes,
    conversionDirectoryRoute,
    ...converterSections().map(section => section.route),
    ...publicDefinitions.map(tool=>'/calculators/'+encodeURIComponent(tool.id)+'/'),
    ...publicConverterDefinitions.map(tool=>'/converters/'+encodeURIComponent(tool.id)+'/'),
    ...FIELD_DIRECTORY.filter(field=>fields.get(field).length>0).map(fieldRoute),
  ];
}
