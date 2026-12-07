package com.dawson.localvoicebook.reader

import android.graphics.Color
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext

class BookPageViewManager : SimpleViewManager<BookPageView>() {
  override fun getName() = "BookPageView"

  override fun createViewInstance(
    reactContext: ThemedReactContext
  ) = BookPageView(reactContext)

  override fun getExportedCustomDirectEventTypeConstants():
    Map<String, Any> =
    (super.getExportedCustomDirectEventTypeConstants()
      ?: mutableMapOf()).apply {
      put(
        "topPageTurn",
        mapOf("registrationName" to "onPageTurn")
      )
      put(
        "topPageTap",
        mapOf("registrationName" to "onPageTap")
      )
    }

  @ReactProp(name = "previousChapterTitle")
  fun setPreviousChapterTitle(view: BookPageView, value: String?) {
    view.setPreviousChapterTitle(value.orEmpty())
  }

  @ReactProp(name = "currentChapterTitle")
  fun setCurrentChapterTitle(view: BookPageView, value: String?) {
    view.setCurrentChapterTitle(value.orEmpty())
  }

  @ReactProp(name = "nextChapterTitle")
  fun setNextChapterTitle(view: BookPageView, value: String?) {
    view.setNextChapterTitle(value.orEmpty())
  }

  @ReactProp(name = "previousText")
  fun setPreviousText(view: BookPageView, value: String?) {
    view.setPreviousText(value.orEmpty())
  }

  @ReactProp(name = "currentText")
  fun setCurrentText(view: BookPageView, value: String?) {
    view.setCurrentText(value.orEmpty())
  }

  @ReactProp(name = "nextText")
  fun setNextText(view: BookPageView, value: String?) {
    view.setNextText(value.orEmpty())
  }

  @ReactProp(name = "previousPageTitle")
  fun setPreviousPageTitle(view: BookPageView, value: String?) {
    view.setPreviousPageTitle(value.orEmpty())
  }

  @ReactProp(name = "pageTitle")
  fun setPageTitle(view: BookPageView, value: String?) {
    view.setPageTitle(value.orEmpty())
  }

  @ReactProp(name = "nextPageTitle")
  fun setNextPageTitle(view: BookPageView, value: String?) {
    view.setNextPageTitle(value.orEmpty())
  }

  @ReactProp(name = "fontSize", defaultFloat = 16f)
  fun setFontSize(view: BookPageView, value: Float) {
    view.setFontSize(value)
  }

  @ReactProp(name = "lineSpacing", defaultFloat = 14f)
  fun setLineSpacing(view: BookPageView, value: Float) {
    view.setLineSpacing(value)
  }

  @ReactProp(name = "paragraphSpacing", defaultFloat = 28f)
  fun setParagraphSpacing(view: BookPageView, value: Float) {
    view.setParagraphSpacing(value)
  }

  @ReactProp(
    name = "pageBackgroundColor",
    customType = "Color",
    defaultInt = Color.WHITE
  )
  fun setPageBackgroundColor(view: BookPageView, value: Int) {
    view.setPageBackgroundColor(value)
  }

  @ReactProp(
    name = "pageTextColor",
    customType = "Color",
    defaultInt = Color.BLACK
  )
  fun setPageTextColor(view: BookPageView, value: Int) {
    view.setPageTextColor(value)
  }
}
