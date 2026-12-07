package com.dawson.localvoicebook.reader

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.events.Event

class BookPageEvent(
  surfaceId: Int,
  viewId: Int,
  private val name: String,
  private val direction: String? = null
) : Event<BookPageEvent>(surfaceId, viewId) {
  override fun getEventName() = name

  override fun getEventData(): WritableMap =
    Arguments.createMap().apply {
      direction?.let { putString("direction", it) }
    }
}
