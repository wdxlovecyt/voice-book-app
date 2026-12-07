import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import {
  Alert,
  FlatList,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Avatar,
  IconButton,
  Text,
} from 'react-native-paper';

import {
  type BookshelfBook,
  useBookshelf,
} from '../../src/contexts/bookshelf';
import { getBookChapters } from '../../src/services/books';
import { isLocalBook } from '../../src/services/localBooks';

function getReadingProgressPercent(book: BookshelfBook, totalChapters: number) {
  if (totalChapters <= 0) {
    return 0;
  }

  const progress =
    (book.readingProgress.chapterId - 1 + book.readingProgress.offset) /
    totalChapters;

  return Math.round(Math.min(1, Math.max(0, progress)) * 100);
}

function BookCard({
  book,
  onDelete,
}: {
  book: BookshelfBook;
  onDelete: () => void;
}) {
  const [totalChapters, setTotalChapters] = useState(0);
  const isLocal = isLocalBook(book.source.source);

  useEffect(() => {
    let isActive = true;

    void getBookChapters(book.source.source, book.source.book_id)
      .then((directory) => {
        if (isActive) {
          setTotalChapters(directory.total);
        }
      })
      .catch(() => {});

    return () => {
      isActive = false;
    };
  }, [book.source.source, book.source.book_id]);

  const progressPercent = getReadingProgressPercent(book, totalChapters);

  return (
    <View style={styles.bookCard}>
      <Pressable
        onPress={() =>
          router.push({
            pathname: '/book/[source]/[bookId]/reader',
            params: {
              source: book.source.source,
              bookId: book.source.book_id,
              chapterId: String(book.readingProgress.chapterId),
              initialOffset: String(book.readingProgress.offset),
              initialProgressUnit: book.readingProgress.offsetUnit ?? 'pixel',
            },
          })
        }
        style={styles.bookOpenButton}>
        <View style={styles.cover}>
          {isLocal ? (
            <>
              <Image
                source={require('../../assets/images/local-book-cover-cyan.png')}
                resizeMode="contain"
                style={styles.coverImage}
              />
              <Text numberOfLines={3} style={styles.coverTitle}>
                {book.title}
              </Text>
              <Text style={styles.localBookTag}>本地书</Text>
            </>
          ) : book.cover ? (
            <Image source={{ uri: book.cover }} style={styles.coverImage} />
          ) : (
            <View style={[styles.coverImage, styles.coverPlaceholder]}>
              <Text variant="headlineMedium">📚</Text>
            </View>
          )}
        </View>
        <View style={styles.titleSlot}>
          <Text
            ellipsizeMode="tail"
            numberOfLines={2}
            style={styles.title}
            variant="titleSmall">
            {book.title}
          </Text>
        </View>
        {!isLocal && book.author ? (
          <Text numberOfLines={1} variant="bodySmall">
            {book.author}
          </Text>
        ) : null}
      </Pressable>
      <View style={styles.progressRow}>
        <Text style={styles.progressText} variant="bodySmall">
          已读 {progressPercent}%
        </Text>
        {isLocal ? <IconButton
          contentStyle={{ alignItems: 'flex-end' }}
          accessibilityLabel={`删除${book.title}`}
          icon="delete-outline"
          iconColor="#999999"
          onPress={onDelete}
          size={20}
          style={styles.deleteButton}
        /> : null}
      </View>
    </View>
  );
}

export default function BookshelfScreen() {
  const { addLocalBook, books, removeLocalBook } = useBookshelf();
  const [isImporting, setIsImporting] = useState(false);
  const items = [
    { type: 'import' as const },
    ...books.map((book) => ({ type: 'book' as const, book })),
  ];

  async function handleImport() {
    try {
      setIsImporting(true);
      const pickedFile = await DocumentPicker.getDocumentAsync({
        // Android 直接读取授权 URI，避免 Expo Go 的宿主缓存目录限制。
        copyToCacheDirectory: Platform.OS !== 'android',
        type: '*/*',
      });

      if (pickedFile.canceled) {
        return;
      }

      const asset = pickedFile.assets[0];
      if (!asset.name.trim().toLowerCase().endsWith('.txt')) {
        Alert.alert('仅支持 TXT 文件', '请选择扩展名为 .txt 的文本书籍。');
        return;
      }

      await addLocalBook(
        asset.name,
        await new File(asset.uri).text(),
      );
    } catch (error) {
      Alert.alert(
        '导入失败',
        error instanceof Error ? error.message : '无法读取该文本文件。',
      );
    } finally {
      setIsImporting(false);
    }
  }

  function confirmDelete(book: BookshelfBook) {
    Alert.alert(
      '删除本地书？',
      `将删除《${book.title}》及其本地缓存数据，且无法恢复。`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => void removeLocalBook(book.source.book_id),
        },
      ],
    );
  }

  return (
    <View style={styles.screen}>
      <Appbar.Header>
        <Appbar.Content title="书架" />
      </Appbar.Header>
      <FlatList
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.listContent}
        data={items}
        keyExtractor={(item) =>
          item.type === 'import'
            ? 'local-import'
            : `${item.book.source.source}-${item.book.source.book_id}`
        }
        numColumns={3}
        renderItem={({ item }) => (
          item.type === 'import' ? (
            <Pressable
              accessibilityLabel="导入本地 TXT 书籍"
              disabled={isImporting}
              onPress={() => void handleImport()}
              style={styles.bookCard}>
              <View style={styles.cover}>
                <Image
                  source={require('../../assets/images/import-book-cover-ochre.png')}
                  resizeMode="contain"
                  style={styles.coverImage}
                />
                <View style={[StyleSheet.absoluteFill, styles.importCover]}>
                  {isImporting ? (
                    <ActivityIndicator />
                  ) : (
                    <Avatar.Icon
                      icon="plus"
                      size={32}
                      color="#79747e"
                      style={{ backgroundColor: '#ffffff' }}
                    />
                  )}
                  <Text
                    numberOfLines={1}
                    variant="titleSmall"
                    style={{ marginTop: 10, textAlign: 'center' }}>
                    导入本地书
                  </Text>
                  <Text
                    numberOfLines={1}
                    variant="bodySmall"
                    style={{ marginTop: 4, textAlign: 'center' }}>
                    免费畅听
                  </Text>
                </View>
              </View>
            </Pressable>
          ) : (
            <BookCard
              book={item.book}
              onDelete={() => confirmDelete(item.book)}
            />
          )
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  listContent: { padding: 12 },
  row: { gap: 12, justifyContent: 'flex-start', marginBottom: 16 },
  bookCard: { flex: 1, maxWidth: '31%', padding: 8 },
  bookOpenButton: { width: '100%' },
  cover: {
    aspectRatio: 2 / 3,
    borderRadius: 6,
    marginBottom: 8,
    width: '100%',
    boxShadow: '1px 3px 4px rgba(0, 0, 0, 0.35)',
  },
  coverPlaceholder: {
    alignItems: 'center',
    backgroundColor: '#eee',
    justifyContent: 'center',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  localBookTag: {
    position: 'absolute',
    top: 0,
    right: 0,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    backgroundColor: '#dceee5',
    color: '#39765a',
    fontSize: 10,
    lineHeight: 14,
  },
  coverTitle: {
    color: '#365f5a',
    fontSize: 12,
    left: 14,
    lineHeight: 20,
    position: 'absolute',
    right: 14,
    top: 42,
  },
  titleSlot: {
    minHeight: 40,
    width: '100%',
  },
  title: {
    color: '#666666',
    lineHeight: 20,
    width: '100%',
  },
  progressRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  progressText: {
    color: '#79747e',
  },
  deleteButton: {
    margin: 0,
  },
  importCover: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
});
