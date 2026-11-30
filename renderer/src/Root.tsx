import React from "react";
import { Composition, Still } from "remotion";
import { Devotional } from "./Devotional";
import { Picture } from "./Picture";
import { Thumbnail, ThumbnailProps } from "./Thumbnail";
import { fontsReady } from "./assets";
import { FPS, Job, totalSeconds } from "./types";
import sample from "../public/sample-day1/job.json";

void fontsReady;

const sampleThumb: ThumbnailProps = {
  image: "sample-day1/thumbnail.jpg",
  title: "Tetap Bersyukur Walau Tuhan Jawab \"Tidak\" untuk Doamu",
  verseRef: "1 Tesalonika 5:16-18",
  brand: "Jawaban.com",
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Devotional"
      component={Devotional}
      width={1920}
      height={1080}
      fps={FPS}
      durationInFrames={FPS * 60}
      defaultProps={{ job: sample as unknown as Job }}
      calculateMetadata={({ props }: { props: { job: Job } }) => ({
        durationInFrames: Math.ceil(totalSeconds(props.job) * FPS),
      })}
    />
    <Still id="Thumbnail" component={Thumbnail} width={1280} height={720} defaultProps={sampleThumb} />
    <Still id="Picture" component={Picture} width={1280} height={720} defaultProps={{ image: "sample-day1/thumbnail.jpg" }} />
  </>
);
