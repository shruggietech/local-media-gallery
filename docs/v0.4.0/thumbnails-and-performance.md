# Thumbnails and performance

The viewer loads previews for the visible part of the gallery and a nearby area as you scroll. Many images can display directly. For larger images and video previews, the installed browser can make a smaller image or capture a still frame. When it cannot make a preview, the gallery may use a placeholder. Open the item to try the original.

## Preview lifetime

Preview work runs automatically and is bounded in the browser. Generated previews are kept in memory while the gallery window is running. There is no thumbnail-generation step to run before browsing, and the viewer does not generate thumbnail files beside your media.

## Large folders

Discovery traverses the selected root and its subdirectories. A large folder, slow network mount, or storage device can delay discovery and the loading of the first previews. The saved index helps reopening a previously scanned location. The browser renders a portion of the list or grid at a time to limit layout work during scrolling.

Use the sidebar or search to narrow the display as needed. A sidebar selection filters the current index. Choose **Open folder** to change the scanned root.
