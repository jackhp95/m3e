import { basicCatalog } from "@a2ui/web_core/catalogs/basic/v1";
import type { Catalog } from "@a2ui/web_core";

import type { CatalogComponent } from "./base";
import { Button } from "./components/button";
import { CheckBox } from "./components/checkbox";
import { ChoicePicker } from "./components/choice-picker";
import { Card, Divider, Modal, Tabs } from "./components/container";
import { DateTimeInput } from "./components/date-time-input";
import { Icon } from "./components/icon";
import { Column, List, Row } from "./components/layout";
import { AudioPlayer, Image, Video } from "./components/media";
import { Slider } from "./components/slider";
import { Text } from "./components/text";
import { TextField } from "./components/text-field";

/** The 18 Basic-catalog components, drawn with M3E, in the Basic catalog's own order. */
export const m3eBasicComponents: readonly CatalogComponent[] = [
  Text,
  Image,
  Icon,
  Video,
  AudioPlayer,
  Row,
  Column,
  List,
  Card,
  Tabs,
  Modal,
  Divider,
  Button,
  TextField,
  CheckBox,
  ChoicePicker,
  Slider,
  DateTimeInput,
];

/**
 * The A2UI Basic catalog drawn with `@m3e/web`.
 *
 * It keeps the Basic catalog's own `catalogId` (and its schemas, functions and instructions), so an
 * agent that targets `https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json` works
 * unchanged. Hand it to a `MessageProcessor` and render with `<a2ui-surface>` from `@a2ui/lit`.
 */
export const m3eBasicCatalog: Catalog<CatalogComponent> = basicCatalog.copyWith({ components: m3eBasicComponents });

export { renderM3eMarkdown, toM3eHeadings } from "./markdown";
export { formatIso, parseIso, resolveKind } from "./internal/datetime";
export { symbolFor } from "./internal/icons";
export { M3eA2uiElement } from "./base";
