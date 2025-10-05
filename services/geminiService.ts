
import { GoogleGenAI, Modality } from "@google/genai";
import { CustomizationParams, DesignStyle } from "../types";

const buildPrompt = (params: CustomizationParams): string => {
  let prompt = `Photorealistically transform the main wall in this image into a living moss wall.`;

  switch (params.style) {
    case DesignStyle.Organic:
      prompt += ' The moss should have a natural, meandering organic flow pattern.';
      break;
    case DesignStyle.Geometric:
      prompt += ' The moss should be arranged in a modern, structured geometric grid pattern, like hexagons or interlocking squares.';
      break;
    case DesignStyle.Minimalist:
      prompt += ' Apply only small, tasteful patches and accents of moss, leaving much of the original wall visible.';
      break;
    case DesignStyle.Full:
      prompt += ' The wall should be completely covered in a full, lush layer of moss.';
      break;
  }

  const densityMap: { [key: number]: string } = {
    0: 'very sparse, thin patches of', 25: 'light and airy', 50: 'medium density',
    75: 'thick and dense', 100: 'extremely lush and overgrown'
  };
  const closestDensityKey = Object.keys(densityMap).map(Number).reduce((a, b) => Math.abs(b - params.density) < Math.abs(a - params.density) ? b : a);
  prompt += ` The moss should be ${densityMap[closestDensityKey]}.`;

  prompt += ` The color palette should be "${params.color}".`;

  if (params.style === DesignStyle.Organic || params.style === DesignStyle.Geometric) {
    const scaleMap: { [key: number]: string } = {
      0: 'small scale, with fine details', 50: 'medium scale', 100: 'large scale, with bold shapes'
    };
    const closestScaleKey = Object.keys(scaleMap).map(Number).reduce((a, b) => Math.abs(b - params.scale) < Math.abs(a - params.scale) ? b : a);
    prompt += ` Use ${scaleMap[closestScaleKey]} for the pattern.`;
  }

  prompt += ' IMPORTANT: Match the existing lighting, shadows, and perspective of the room perfectly. The moss texture should look realistic and blend seamlessly with the original wall surface. Do not change any other part of the image except for the wall.';

  return prompt;
};

export const generateMossWall = async (
  base64Image: string,
  mimeType: string,
  params: CustomizationParams
): Promise<string> => {
  if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set");
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  const prompt = buildPrompt(params);

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { inlineData: { data: base64Image, mimeType: mimeType } },
          { text: prompt },
        ],
      },
      config: {
        responseModalities: [Modality.IMAGE, Modality.TEXT],
      },
    });

    const imagePart = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);
    if (imagePart && imagePart.inlineData) {
      return imagePart.inlineData.data;
    } else {
      throw new Error("No image was generated in the response.");
    }
  } catch (error) {
    console.error("Error generating moss wall:", error);
    throw new Error("Failed to generate moss wall design. The model may have refused to process the request.");
  }
};
