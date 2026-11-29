import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { ImagePlus } from "lucide-react-native";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { showDialog } from "@/lib/appDialog";

import { CoverImage } from "@/components/CoverImage";
import { compressImage } from "@/lib/compressImage";
import { colors, mediaAspectRatio, radius, spacing } from "@/theme";

const DEFAULT_ASPECT: [number, number] = [16, 9];

export interface PickedImage {
  uri: string;
  mimeType: string | null;
  fileSize: number | null;
}

interface ImagePickerFieldProps {
  label: string;
  value: PickedImage | null;
  previewUrl?: string | null;
  onChange: (next: PickedImage | null) => void;
  hint?: string;
  aspect?: [number, number];
  frameHeight?: number;
  shape?: "rect" | "circle";
  allowClear?: boolean;
}

export function ImagePickerField({
  label,
  value,
  previewUrl,
  onChange,
  hint = "Large photos are resized automatically",
  aspect = DEFAULT_ASPECT,
  frameHeight = 160,
  shape = "rect",
  allowClear = true,
}: ImagePickerFieldProps) {
  const displayUri = value?.uri ?? previewUrl ?? null;
  const isCircle = shape === "circle";
  const isCoverFrame = !isCircle && aspect[0] === 16 && aspect[1] === 9;
  const [preparing, setPreparing] = useState(false);

  const pick = useCallback(async () => {
    if (preparing) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showDialog(
        "Permission needed",
        "Allow photo library access to upload an image.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.85,
      allowsEditing: true,
      aspect,
    });

    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    setPreparing(true);
    try {
      const compressed = await compressImage({
        uri: asset.uri,
        width: asset.width,
        height: asset.height,
        fileSize: asset.fileSize,
        mimeType: asset.mimeType,
        maxEdge: isCircle ? 1024 : undefined,
      });
      if (compressed.fileSize != null && compressed.fileSize > 5 * 1024 * 1024) {
        showDialog(
          "Image too large",
          "That photo is still over 5MB after resizing. Please choose another.",
        );
        return;
      }
      onChange({
        uri: compressed.uri,
        mimeType: compressed.mimeType,
        fileSize: compressed.fileSize,
      });
    } catch {
      showDialog(
        "Couldn't prepare that image",
        "Try a different photo. Large pictures are resized before upload.",
      );
    } finally {
      setPreparing(false);
    }
  }, [aspect, isCircle, onChange, preparing]);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => void pick()}
        style={({ pressed }) => [
          styles.frame,
          isCoverFrame
            ? { width: "100%", aspectRatio: mediaAspectRatio }
            : { height: frameHeight },
          isCircle && styles.frameCircle,
          isCircle && { width: frameHeight, height: frameHeight },
          pressed && styles.pressed,
        ]}
      >
        {preparing ? (
          <View style={styles.placeholder}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.placeholderTitle}>Preparing image</Text>
          </View>
        ) : displayUri ? (
          isCoverFrame ? (
            <CoverImage uri={displayUri} />
          ) : (
            <Image source={{ uri: displayUri }} style={styles.preview} contentFit="cover" />
          )
        ) : (
          <View style={styles.placeholder}>
            <ImagePlus color={colors.onSurfaceVariant} size={28} />
            <Text style={styles.placeholderTitle}>Tap to upload</Text>
            <Text style={styles.placeholderHint}>{hint}</Text>
          </View>
        )}
      </Pressable>
      {displayUri && allowClear ? (
        <Pressable onPress={() => onChange(null)}>
          <Text style={styles.clear}>Remove image</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.sm,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.onSurfaceVariant,
  },
  frame: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.outlineVariant,
    overflow: "hidden",
    backgroundColor: colors.surfaceContainerLow,
  },
  frameCircle: {
    alignSelf: "center",
    borderRadius: radius.pill,
  },
  pressed: {
    opacity: 0.9,
  },
  preview: {
    width: "100%",
    height: "100%",
  },
  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  placeholderTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.onSurfaceVariant,
  },
  placeholderHint: {
    fontSize: 11,
    color: colors.onSurfaceVariant,
    textAlign: "center",
  },
  clear: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.primary,
  },
});
