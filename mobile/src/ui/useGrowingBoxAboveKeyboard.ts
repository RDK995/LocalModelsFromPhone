/**
 * M63zb (FR124 "and what is typed"): keep a growing multi-line box's newest
 * line above the keyboard.
 *
 * The ScrollView's automaticallyAdjustKeyboardInsets scrolls the focused box
 * into view when the keyboard opens or changes size, but not when a
 * multi-line box grows by a line as the owner types. So each multi-line box
 * calls keepBoxAboveKeyboard(itsRef.current) from onContentSizeChange: if it
 * is the focused box and the keyboard is up, the box is measured on screen
 * and the ScrollView is scrolled only as far as that box needs
 * (scrollToShowBoxBottom). Never scrollToEnd: these screens have a lot below
 * their boxes, so that would throw the box off the top.
 *
 * The scroll is not animated so the scroll offset tracked from onScroll and
 * the next measurement always agree, even when lines are added quickly.
 */
import { useCallback, useRef } from "react";
import {
  Keyboard,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView,
  type TextInput,
} from "react-native";
import { scrollToShowBoxBottom } from "./growingBox";

/**
 * A multi-line box's ref type. Screens write useRef<GrowingBox>(null) so the
 * text "<TextInput" appears only where a box is drawn (the keyboard structure
 * tests find boxes by that text).
 */
export type GrowingBox = TextInput;

export function useGrowingBoxAboveKeyboard() {
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = e.nativeEvent.contentOffset.y;
  }, []);

  const keepBoxAboveKeyboard = useCallback((box: GrowingBox | null) => {
    if (box === null || !box.isFocused()) return;
    const keyboard = Keyboard.metrics();
    if (keyboard === undefined) return;
    box.measureInWindow((_x, y, _width, height) => {
      const target = scrollToShowBoxBottom({
        scrollY: scrollY.current,
        boxTop: y,
        boxHeight: height,
        keyboardTop: keyboard.screenY,
      });
      if (target !== null) scrollRef.current?.scrollTo({ y: target, animated: false });
    });
  }, []);

  return { scrollRef, onScroll, keepBoxAboveKeyboard };
}
