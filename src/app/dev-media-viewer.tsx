import Feather from '@react-native-vector-icons/feather';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import {
    ApplicantMediaViewer,
    Screen,
    type ApplicantMediaItem,
} from '@/components/workspace';
import { getApplicationSubmission, getDatabase } from '@/db';

const SAMPLE_ITEMS: ApplicantMediaItem[] = [
  {
    id: 'dev-image-1',
    kind: 'image',
    uri: 'https://picsum.photos/id/1015/1200/1600',
    fileName: 'portfolio-01.jpg',
    fileType: 'image/jpeg',
    fileSize: 0,
    fieldLabel: 'Portfolio images',
  },
  {
    id: 'dev-video-1',
    kind: 'video',
    uri: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    fileName: 'intro-video.mp4',
    fileType: 'video/mp4',
    fileSize: 0,
    fieldLabel: 'Introduction video',
  },
  {
    id: 'dev-image-2',
    kind: 'image',
    uri: 'https://picsum.photos/id/1025/1200/1600',
    fileName: 'portfolio-02.jpg',
    fileType: 'image/jpeg',
    fileSize: 0,
    fieldLabel: 'Portfolio images',
  },
  {
    id: 'dev-broken-image',
    kind: 'image',
    uri: 'https://example.invalid/missing-image.jpg',
    fileName: 'missing-image.jpg',
    fileType: 'image/jpeg',
    fileSize: 0,
    fieldLabel: 'Broken attachment test',
  },
];

const TEST_DOCUMENT_IDS = ['dev-media-image-1', 'dev-media-video-1'];

export default function DevMediaViewerScreen() {
  const [viewer, setViewer] = useState<{
    items: ApplicantMediaItem[];
    index: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const addTestAttachments = async () => {
    setBusy(true);

    try {
      const submission = await getApplicationSubmission('app-amara');
      const uploadFields =
        submission?.sections
          .flatMap((section) => section.fields)
          .filter((field) => field.type === 'file_upload') ?? [];

      const imageFieldId = uploadFields[0]?.id ?? null;
      const videoFieldId = uploadFields[1]?.id ?? uploadFields[0]?.id ?? null;
      const db = await getDatabase();
      const now = new Date().toISOString();

      await db.runAsync(
        `INSERT OR REPLACE INTO application_documents (
          id, application_id, field_id, file_name, file_type, file_size,
          storage_path, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'dev-media-image-1',
          'app-amara',
          imageFieldId,
          'portfolio-01.jpg',
          'image/jpeg',
          0,
          'https://picsum.photos/id/1015/1200/1600',
          now,
        ],
      );

      await db.runAsync(
        `INSERT OR REPLACE INTO application_documents (
          id, application_id, field_id, file_name, file_type, file_size,
          storage_path, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          'dev-media-video-1',
          'app-amara',
          videoFieldId,
          'process-demo.mp4',
          'video/mp4',
          0,
          'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
          now,
        ],
      );

      Alert.alert(
        'Test attachments added',
        `Open Applicants, then Amara Okafor. Image field: ${
          uploadFields[0]?.label ?? 'Other uploaded documents'
        }. Video field: ${
          uploadFields[1]?.label ??
          uploadFields[0]?.label ??
          'Other uploaded documents'
        }.`,
      );
    } catch (error: unknown) {
      Alert.alert(
        'Could not add test attachments',
        error instanceof Error ? error.message : 'Unknown error',
      );
    } finally {
      setBusy(false);
    }
  };

  const removeTestAttachments = async () => {
    setBusy(true);

    try {
      const db = await getDatabase();

      await db.runAsync(
        `DELETE FROM application_documents WHERE id IN (?, ?)`,
        TEST_DOCUMENT_IDS,
      );

      Alert.alert(
        'Test attachments removed',
        'The seeded application is back to its original state.',
      );
    } catch (error: unknown) {
      Alert.alert(
        'Could not remove test attachments',
        error instanceof Error ? error.message : 'Unknown error',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text className="font-poppins text-[10px] font-semibold uppercase tracking-[2.5px] text-steel">
        Developer tools
      </Text>
      <Text
        accessibilityRole="header"
        className="mt-1 font-poppins text-[30px] font-bold tracking-[-1px] text-mist">
        Media viewer
      </Text>
      <Text className="mt-1 font-pt-serif text-[13.5px] leading-[20px] text-muted">
        Temporary checks for the applicant image and video viewer.
      </Text>

      <View className="mt-5 gap-3">
        <DevAction
          label="Open sample viewer"
          detail="Image, video, second image and a broken image"
          onPress={() => setViewer({ items: SAMPLE_ITEMS, index: 0 })}
        />
        <DevAction
          label="Open at the video"
          detail="Checks the initial index and that video does not autoplay"
          onPress={() => setViewer({ items: SAMPLE_ITEMS, index: 1 })}
        />
        <DevAction
          label="Add test attachments to Amara"
          detail="Adds an image and a video to the seeded app-amara application"
          disabled={busy}
          onPress={addTestAttachments}
        />
        <DevAction
          label="Remove test attachments"
          detail="Deletes only the dev-media-* document rows"
          disabled={busy}
          onPress={removeTestAttachments}
        />
        <DevAction
          label="Open applicants"
          detail="Then open Amara Okafor and scroll to the upload fields"
          onPress={() => router.push('/applicants')}
        />
      </View>

      <Text className="mt-5 font-pt-serif text-[12px] leading-[18px] text-steel">
        This screen and the Developer section in More are development-only.
        Remove them after checking the viewer.
      </Text>

      {viewer ? (
        <ApplicantMediaViewer
          items={viewer.items}
          initialIndex={viewer.index}
          onClose={() => setViewer(null)}
        />
      ) : null}
    </Screen>
  );
}

function DevAction({
  label,
  detail,
  onPress,
  disabled = false,
}: {
  label: string;
  detail: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`rounded-2xl border border-outline bg-surface p-4 active:opacity-80 ${
        disabled ? 'opacity-50' : ''
      }`}>
      <View className="flex-row items-center gap-3">
        <View className="h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-carbon">
          <Feather name="play" size={16} color="#c6f04a" />
        </View>

        <View className="flex-1">
          <Text className="font-poppins text-[13px] font-semibold text-mist">
            {label}
          </Text>
          <Text className="mt-0.5 font-pt-serif text-[11.5px] leading-[16px] text-muted">
            {detail}
          </Text>
        </View>

        <Feather name="chevron-right" size={16} color="#a3aab3" />
      </View>
    </Pressable>
  );
}
