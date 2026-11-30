import React from "react";
import { AbsoluteFill, Img } from "remotion";
import { asset } from "./assets";

// Just one picture, full frame. The worker renders this as a JPG to turn
// WEBP/PNG thumbnails into a 1280x720 JPG.
export type PictureProps = { image: string };

export const Picture: React.FC<PictureProps> = ({ image }) => (
  <AbsoluteFill style={{ backgroundColor: "black" }}>
    <Img src={asset(image)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  </AbsoluteFill>
);
