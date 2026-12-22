import { createStampTool } from "@editor/tools/stamp/createStampTool";

const AddText = createStampTool({
  toolId: "addText",
  translationScope: "addText",
  allowedSignatureSources: ["text"],
  defaultSignatureSource: "text",
  defaultSignatureType: "text",
  enableApplyAction: true,
});

export default AddText;
