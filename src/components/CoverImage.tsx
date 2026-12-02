import { Image, type ImageLoadEventData } from "expo-image";
import { memo, useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { colors, mediaAspectRatio } from "@/theme";

interface CoverImageProps {
  uri: string | null | undefined;
  /** Extra frame styles (radius, margins). The frame is always 16:9. */
  style?: StyleProp<ViewStyle>;
  transition?: number;
  /** Overlays (badges, buttons) and the fallback when `uri` is empty. */
  children?: ReactNode;
}

/**
 * Largest scale-up applied to a photo that is not 16:9.
 * 1.25 closes the side gaps on a poster close to 16:9. Past that, the
 * blurred backdrop stays so a square or portrait upload is not cropped hard.
 */
const MAX_COVER_ZOOM = 1.25;

type Size = { width: number; height: number };

/**
 * 16:9 (the frame's own ratio) is drawn at its real size and fills the slot.
 * Any other ratio is scaled up from "show the whole photo" toward filling
 * the frame, and stopped at {@link MAX_COVER_ZOOM}.
 */
function fitSharpImage(frame: Size, image: Size) {
  const frameAspect = frame.width / frame.height;
  const imageAspect = image.width / image.height;
  const mismatch =
    Math.max(imageAspect, frameAspect) / Math.min(imageAspect, frameAspect);
  const zoom = Math.min(mismatch, MAX_COVER_ZOOM);
  const contain = Math.min(
    frame.width / image.width,
    frame.height / image.height,
  );
  const width = Math.ceil(image.width * contain * zoom);
  const height = Math.ceil(image.height * contain * zoom);

  return {
    needsBackdrop: mismatch > MAX_COVER_ZOOM,
    style: {
      position: "absolute" as const,
      width,
      height,
      left: Math.round((frame.width - width) / 2),
      top: Math.round((frame.height - height) / 2),
    },
  };
}

/**
 * 16:9 frame for deal and event photos. A matching upload fills the frame.
 * Anything else zooms in slightly from the center. A blurred copy covers
 * whatever the zoom does not reach.
 */
export const CoverImage = memo(function CoverImage({
  uri,
  style,
  transition = 180,
  children,
}: CoverImageProps) {
  const uriRef = useRef(uri);
  uriRef.current = uri;
  const [frame, setFrame] = useState<Size | null>(null);
  const [source, setSource] = useState<(Size & { uri: string }) | null>(null);

  const imageSource = useMemo(() => (uri ? { uri } : undefined), [uri]);
  const loaded = source?.uri === uri ? source : null;
  const sharpFit = useMemo(
    () =>
      loaded && frame && frame.width > 0 && frame.height > 0
        ? fitSharpImage(frame, loaded)
        : null,
    [frame, loaded],
  );

  const onLoad = useCallback(
    (event: ImageLoadEventData) => {
      const loadedUri = uri;
      const { width, height } = event.source;
      if (!loadedUri || width <= 0 || height <= 0) return;
      setSource((current) => {
        if (uriRef.current !== loadedUri) return current;
        if (
          current?.uri === loadedUri &&
          current.width === width &&
          current.height === height
        ) {
          return current;
        }
        return { uri: loadedUri, width, height };
      });
    },
    [uri],
  );

  return (
    <View
      style={[styles.frame, style]}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setFrame((prev) => {
          if (
            prev &&
            Math.abs(prev.width - width) < 0.5 &&
            Math.abs(prev.height - height) < 0.5
          ) {
            return prev;
          }
          return { width, height };
        });
      }}
    >
      {uri && imageSource ? (
        <>
          {sharpFit?.needsBackdrop ? (
            <>
              <Image
                source={imageSource}
                recyclingKey={uri}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                blurRadius={28}
                accessibilityElementsHidden
              />
              <View style={styles.scrim} pointerEvents="none" />
            </>
          ) : null}
          <Image
            key={uri}
            recyclingKey={uri}
            source={imageSource}
            style={sharpFit?.style ?? styles.pending}
            contentFit="cover"
            transition={transition}
            onLoad={onLoad}
          />
        </>
      ) : null}
      {children}
    </View>
  );
});

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    aspectRatio: mediaAspectRatio,
    overflow: "hidden",
    backgroundColor: colors.surfaceContainer,
  },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  pending: {
    ...StyleSheet.absoluteFill,
    opacity: 0,
  },
});
