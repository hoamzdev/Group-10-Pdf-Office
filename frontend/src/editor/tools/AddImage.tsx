import { createStampTool } from "@editor/tools/stamp/createStampTool";

const AddImage = createStampTool({
  toolId: "addImage",
  translationScope: "addImage",
  allowedSignatureSources: ["image"],
  defaultSignatureSource: "image",
  defaultSignatureType: "image",
  enableApplyAction: true,
});

export default AddImage;
