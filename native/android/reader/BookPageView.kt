package com.dawson.localvoicebook.reader

import android.animation.Animator
import android.animation.AnimatorListenerAdapter
import android.animation.ValueAnimator
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Shader
import android.text.Layout
import android.text.SpannableString
import android.text.Spanned
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import android.text.style.LineHeightSpan
import android.util.TypedValue
import android.view.MotionEvent
import android.view.View
import android.view.animation.DecelerateInterpolator
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin

class BookPageView(
  private val reactContext: ThemedReactContext
) : View(reactContext) {
  companion object {
    private const val DIRECTION_NONE = 0
    private const val DIRECTION_NEXT = 1
    private const val DIRECTION_PREVIOUS = -1
    private const val MESH_COLUMNS = 40
    private const val MESH_ROWS = 40
  }

  private var previousText = ""
  private var currentText = ""
  private var nextText = ""
  private var previousChapterTitle = ""
  private var currentChapterTitle = ""
  private var nextChapterTitle = ""
  private var previousPageTitle = ""
  private var pageTitle = ""
  private var nextPageTitle = ""
  private var fontSize = 16f
  private var lineSpacing = 14f
  private var paragraphSpacing = 28f
  private var pageBackgroundColor = Color.WHITE
  private var pageTextColor = Color.BLACK
  private var previousPageBitmap: Bitmap? = null
  private var currentPageBitmap: Bitmap? = null
  private var nextPageBitmap: Bitmap? = null
  private var downX = 0f
  private var downY = 0f
  private var turnY = 0f
  private var turnDirection = DIRECTION_NONE
  private var turnProgress = 0f
  private var turnAnimator: ValueAnimator? = null
  private val meshVertices =
    FloatArray((MESH_COLUMNS + 1) * (MESH_ROWS + 1) * 2)
  private val meshPaint = Paint(Paint.FILTER_BITMAP_FLAG)
  private val shadowPaint = Paint()
  private val pageBackPath = Path()
  private val pageEdgePath = Path()

  private data class FoldGeometry(
    val centerX: Float,
    val centerY: Float,
    val normalX: Float,
    val normalY: Float,
    val radius: Float
  )

  fun setPreviousChapterTitle(value: String) {
    if (previousChapterTitle == value) return
    previousChapterTitle = value
    rebuildPages()
  }

  fun setCurrentChapterTitle(value: String) {
    if (currentChapterTitle == value) return
    currentChapterTitle = value
    rebuildPages()
  }

  fun setNextChapterTitle(value: String) {
    if (nextChapterTitle == value) return
    nextChapterTitle = value
    rebuildPages()
  }

  fun setPreviousText(value: String) {
    if (previousText == value) return
    previousText = value
    rebuildPages()
  }

  fun setCurrentText(value: String) {
    if (currentText == value) return
    resetTurn()
    currentText = value
    rebuildPages()
  }

  fun setNextText(value: String) {
    if (nextText == value) return
    nextText = value
    rebuildPages()
  }

  fun setPreviousPageTitle(value: String) {
    if (previousPageTitle == value) return
    previousPageTitle = value
    rebuildPages()
  }

  fun setPageTitle(value: String) {
    if (pageTitle == value) return
    pageTitle = value
    rebuildPages()
  }

  fun setNextPageTitle(value: String) {
    if (nextPageTitle == value) return
    nextPageTitle = value
    rebuildPages()
  }

  fun setFontSize(value: Float) {
    if (fontSize == value) return
    fontSize = value
    rebuildPages()
  }

  fun setLineSpacing(value: Float) {
    if (lineSpacing == value) return
    lineSpacing = value
    rebuildPages()
  }

  fun setParagraphSpacing(value: Float) {
    if (paragraphSpacing == value) return
    paragraphSpacing = value
    rebuildPages()
  }

  fun setPageBackgroundColor(value: Int) {
    if (pageBackgroundColor == value) return
    pageBackgroundColor = value
    rebuildPages()
  }

  fun setPageTextColor(value: Int) {
    if (pageTextColor == value) return
    pageTextColor = value
    rebuildPages()
  }

  override fun onSizeChanged(
    width: Int,
    height: Int,
    oldWidth: Int,
    oldHeight: Int
  ) {
    super.onSizeChanged(width, height, oldWidth, oldHeight)
    rebuildPages()
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    canvas.drawColor(pageBackgroundColor)

    when (turnDirection) {
      DIRECTION_NEXT -> {
        nextPageBitmap?.let { canvas.drawBitmap(it, 0f, 0f, null) }
        currentPageBitmap?.let {
          drawCurl(
            canvas,
            it,
            turnProgress
          )
        }
      }

      DIRECTION_PREVIOUS -> {
        previousPageBitmap?.let { canvas.drawBitmap(it, 0f, 0f, null) }
        currentPageBitmap?.let {
          drawCurl(
            canvas,
            it,
            turnProgress
          )
        }
      }

      else ->
        currentPageBitmap?.let { canvas.drawBitmap(it, 0f, 0f, null) }
    }
  }

  override fun onTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        resetTurn()
        downX = event.x
        downY = event.y
        turnDirection = DIRECTION_NONE
        turnProgress = 0f
        parent?.requestDisallowInterceptTouchEvent(true)
        return true
      }

      MotionEvent.ACTION_MOVE -> {
        val distance = event.x - downX
        turnY = event.y - downY

        turnDirection =
          if (distance < 0f && nextText.isNotBlank()) {
            DIRECTION_NEXT
          } else if (
            distance > 0f &&
            previousText.isNotBlank()
          ) {
            DIRECTION_PREVIOUS
          } else {
            DIRECTION_NONE
          }

        turnProgress =
          if (turnDirection == DIRECTION_NONE || width <= 0) {
            0f
          } else {
            (abs(distance) / (width * 2f)).coerceIn(0f, 1f)
          }
        invalidate()
        return true
      }

      MotionEvent.ACTION_UP -> {
        if (abs(event.x - downX) < dp(8f)) {
          performClick()
          resetTurn()
        } else {
          settleTurn(turnProgress >= 0.125f)
        }
        parent?.requestDisallowInterceptTouchEvent(false)
        return true
      }

      MotionEvent.ACTION_CANCEL -> {
        settleTurn(false)
        parent?.requestDisallowInterceptTouchEvent(false)
        return true
      }
    }

    return super.onTouchEvent(event)
  }

  override fun performClick(): Boolean {
    super.performClick()
    dispatchEvent("topPageTap")
    return true
  }

  override fun onDetachedFromWindow() {
    turnAnimator?.cancel()
    turnAnimator = null
    previousPageBitmap?.recycle()
    currentPageBitmap?.recycle()
    nextPageBitmap?.recycle()
    previousPageBitmap = null
    currentPageBitmap = null
    nextPageBitmap = null
    super.onDetachedFromWindow()
  }

  private fun settleTurn(complete: Boolean) {
    val completedDirection = turnDirection

    if (completedDirection == DIRECTION_NONE) {
      resetTurn()
      return
    }

    val targetProgress = if (complete) 1f else 0f
    val startY = turnY
    var wasCancelled = false

    turnAnimator?.cancel()
    turnAnimator = ValueAnimator
      .ofFloat(turnProgress, targetProgress)
      .apply {
        duration =
          (abs(targetProgress - turnProgress) * 220f)
            .toLong()
            .coerceAtLeast(80L)
        interpolator = DecelerateInterpolator()
        addUpdateListener { animator ->
          turnProgress = animator.animatedValue as Float
          turnY = startY * (1f - animator.animatedFraction)
          invalidate()
        }
        addListener(object : AnimatorListenerAdapter() {
          override fun onAnimationCancel(animation: Animator) {
            wasCancelled = true
          }

          override fun onAnimationEnd(animation: Animator) {
            if (wasCancelled) return
            turnAnimator = null

            if (complete) {
              dispatchEvent(
                "topPageTurn",
                if (completedDirection == DIRECTION_NEXT) {
                  "next"
                } else {
                  "previous"
                }
              )
              postDelayed({
                if (
                  turnDirection == completedDirection &&
                  turnProgress == 1f
                ) {
                  resetTurn()
                }
              }, 500L)
            } else {
              resetTurn()
            }
          }
        })
        start()
      }
  }

  private fun resetTurn() {
    turnAnimator?.cancel()
    turnAnimator = null
    turnDirection = DIRECTION_NONE
    turnProgress = 0f
    turnY = 0f
    invalidate()
  }

  private fun dispatchEvent(
    name: String,
    direction: String? = null
  ) {
    UIManagerHelper
      .getEventDispatcherForReactTag(reactContext, id)
      ?.dispatchEvent(
        BookPageEvent(
          UIManagerHelper.getSurfaceId(reactContext),
          id,
          name,
          direction
        )
      )
  }

  private fun rebuildPages() {
    if (width <= 0 || height <= 0) {
      invalidate()
      return
    }

    val nextPreviousPageBitmap = createPageBitmap(
      previousText,
      previousPageTitle,
      previousChapterTitle
    )
    val nextCurrentPageBitmap = createPageBitmap(
      currentText,
      pageTitle,
      currentChapterTitle
    )
    val nextFollowingPageBitmap = createPageBitmap(
      nextText,
      nextPageTitle,
      nextChapterTitle
    )

    previousPageBitmap?.recycle()
    currentPageBitmap?.recycle()
    nextPageBitmap?.recycle()
    previousPageBitmap = nextPreviousPageBitmap
    currentPageBitmap = nextCurrentPageBitmap
    nextPageBitmap = nextFollowingPageBitmap
    invalidate()
  }

  private fun createPageBitmap(
    text: String,
    title: String,
    chapterStatusTitle: String
  ): Bitmap {
    val bitmap = Bitmap.createBitmap(
      width,
      height,
      Bitmap.Config.ARGB_8888
    )
    val bitmapCanvas = Canvas(bitmap)
    bitmapCanvas.drawColor(pageBackgroundColor)

    val chapterStatusHeight = dp(36f)
    val chapterStatusPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.rgb(138, 138, 138)
      textSize = sp(12f)
    }
    val chapterStatusText = TextUtils.ellipsize(
      chapterStatusTitle,
      chapterStatusPaint,
      (width - dp(32f)).coerceAtLeast(1f),
      TextUtils.TruncateAt.END
    )
    bitmapCanvas.drawText(
      chapterStatusText.toString(),
      dp(16f),
      chapterStatusHeight / 2f -
        (chapterStatusPaint.ascent() + chapterStatusPaint.descent()) / 2f,
      chapterStatusPaint
    )

    val horizontalPadding = dp(24f)
    val verticalPadding = dp(24f)
    val contentWidth = (width - horizontalPadding * 2)
      .toInt()
      .coerceAtLeast(1)
    var top = chapterStatusHeight + verticalPadding

    if (title.isNotBlank()) {
      val titlePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
        color = pageTextColor
        textSize = sp(fontSize + 6f)
      }
      val titleLayout = createLayout(
        title,
        titlePaint,
        contentWidth,
        0f
      )

      bitmapCanvas.save()
      bitmapCanvas.translate(horizontalPadding, top)
      titleLayout.draw(bitmapCanvas)
      bitmapCanvas.restore()
      top += titleLayout.height + dp(24f)
    }

    val bodyPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      color = pageTextColor
      textSize = sp(fontSize)
    }
    val lineHeightPx = sp(fontSize + lineSpacing)

    text
      .split(Regex("\\n+"))
      .filter(String::isNotBlank)
      .forEach { paragraph ->
        if (top >= height - verticalPadding) return@forEach

        val layout = createLayout(
          "　　$paragraph",
          bodyPaint,
          contentWidth,
          lineHeightPx
        )

        bitmapCanvas.save()
        bitmapCanvas.translate(horizontalPadding, top)
        layout.draw(bitmapCanvas)
        bitmapCanvas.restore()
        top += layout.height + dp(paragraphSpacing)
      }

    return bitmap
  }

  private fun drawCurl(
    canvas: Canvas,
    bitmap: Bitmap,
    progress: Float
  ) {
    if (progress <= 0f) {
      canvas.drawBitmap(bitmap, 0f, 0f, null)
      return
    }
    if (progress >= 1f) return

    val fold = buildMesh(progress)

    shadowPaint.shader = null
    shadowPaint.style = Paint.Style.FILL
    for (step in 6 downTo 1) {
      val offset = dp(step * 3f)
      shadowPaint.color = Color.argb((8 - step) * 2, 0, 0, 0)
      canvas.save()
      canvas.translate(
        fold.normalX * offset,
        fold.normalY * offset
      )
      canvas.drawPath(pageBackPath, shadowPaint)
      canvas.restore()
    }

    canvas.drawBitmapMesh(
      bitmap,
      MESH_COLUMNS,
      MESH_ROWS,
      meshVertices,
      0,
      null,
      0,
      meshPaint
    )

    shadowPaint.color = Color.argb(
      224,
      Color.red(pageBackgroundColor),
      Color.green(pageBackgroundColor),
      Color.blue(pageBackgroundColor)
    )
    canvas.drawPath(pageBackPath, shadowPaint)

    shadowPaint.shader = LinearGradient(
      fold.centerX - fold.normalX * fold.radius * 2f,
      fold.centerY - fold.normalY * fold.radius * 2f,
      fold.centerX,
      fold.centerY,
      Color.TRANSPARENT,
      0x48000000,
      Shader.TileMode.CLAMP
    )
    canvas.drawPath(pageBackPath, shadowPaint)
    shadowPaint.shader = null

    shadowPaint.style = Paint.Style.STROKE
    shadowPaint.strokeWidth = dp(0.7f)
    shadowPaint.color = 0x50000000
    canvas.drawPath(pageEdgePath, shadowPaint)
    shadowPaint.style = Paint.Style.FILL
  }

  private fun buildMesh(progress: Float): FoldGeometry {
    val cornerX =
      if (turnDirection == DIRECTION_PREVIOUS) 0f else width.toFloat()
    val cornerY = if (downY < height / 2f) 0f else height.toFloat()
    val targetX =
      if (turnDirection == DIRECTION_PREVIOUS) {
        width * progress * 2f
      } else {
        width * (1f - progress * 2f)
      }
    val targetY = (cornerY + turnY).coerceIn(0f, height.toFloat())
    val distance = hypot(cornerX - targetX, cornerY - targetY)
    val fold = FoldGeometry(
      centerX = (cornerX + targetX) / 2f,
      centerY = (cornerY + targetY) / 2f,
      normalX = (cornerX - targetX) / distance,
      normalY = (cornerY - targetY) / distance,
      radius = min(dp(24f), distance / (2f * PI.toFloat()))
    )
    val halfArc = fold.radius * PI.toFloat() / 2f
    var vertexOffset = 0

    for (row in 0..MESH_ROWS) {
      val sourceY = row.toFloat() / MESH_ROWS * height

      for (column in 0..MESH_COLUMNS) {
        val sourceX = column.toFloat() / MESH_COLUMNS * width
        val signedDistance =
          (sourceX - fold.centerX) * fold.normalX +
            (sourceY - fold.centerY) * fold.normalY
        val projectedDistance =
          when {
            signedDistance <= -halfArc -> signedDistance
            signedDistance >= halfArc -> -signedDistance
            else ->
              fold.radius *
                sin((signedDistance + halfArc) / fold.radius) -
                halfArc
          }
        val displacement = projectedDistance - signedDistance

        meshVertices[vertexOffset] =
          sourceX + fold.normalX * displacement
        meshVertices[vertexOffset + 1] =
          sourceY + fold.normalY * displacement
        vertexOffset += 2
      }
    }

    pageBackPath.rewind()
    for (row in 0 until MESH_ROWS) {
      for (column in 0 until MESH_COLUMNS) {
        val topLeft = (row * (MESH_COLUMNS + 1) + column) * 2
        val topRight = topLeft + 2
        val bottomLeft = topLeft + (MESH_COLUMNS + 1) * 2
        val bottomRight = bottomLeft + 2
        val cross =
          (meshVertices[topRight] - meshVertices[topLeft]) *
            (meshVertices[bottomLeft + 1] - meshVertices[topLeft + 1]) -
            (meshVertices[topRight + 1] - meshVertices[topLeft + 1]) *
            (meshVertices[bottomLeft] - meshVertices[topLeft])

        if (cross >= 0f) continue

        pageBackPath.moveTo(
          meshVertices[topLeft], meshVertices[topLeft + 1]
        )
        pageBackPath.lineTo(
          meshVertices[topRight], meshVertices[topRight + 1]
        )
        pageBackPath.lineTo(
          meshVertices[bottomRight], meshVertices[bottomRight + 1]
        )
        pageBackPath.lineTo(
          meshVertices[bottomLeft], meshVertices[bottomLeft + 1]
        )
        pageBackPath.close()
      }
    }

    pageEdgePath.rewind()
    fun edgePoint(row: Int, column: Int) {
      val index = (row * (MESH_COLUMNS + 1) + column) * 2
      pageEdgePath.lineTo(meshVertices[index], meshVertices[index + 1])
    }

    pageEdgePath.moveTo(meshVertices[0], meshVertices[1])
    for (column in 1..MESH_COLUMNS) edgePoint(0, column)
    for (row in 1..MESH_ROWS) edgePoint(row, MESH_COLUMNS)
    for (column in MESH_COLUMNS - 1 downTo 0) {
      edgePoint(MESH_ROWS, column)
    }
    for (row in MESH_ROWS - 1 downTo 1) edgePoint(row, 0)
    pageEdgePath.close()

    return fold
  }

  private fun createLayout(
    text: String,
    paint: TextPaint,
    width: Int,
    lineHeight: Float
  ): StaticLayout {
    val content = SpannableString(text)
    if (lineHeight > 0f) {
      val height = ceil(lineHeight.toDouble()).toInt()
      content.setSpan(
        LineHeightSpan { value, start, end, _, _, fm ->
          val leading = height - (fm.descent - fm.ascent)
          fm.ascent -= ceil(leading / 2.0).toInt()
          fm.descent += floor(leading / 2.0).toInt()
          if (start == 0) fm.top = fm.ascent
          if (end == value.length) fm.bottom = fm.descent
        },
        0,
        content.length,
        Spanned.SPAN_EXCLUSIVE_EXCLUSIVE
      )
    }
    return StaticLayout.Builder
      .obtain(content, 0, content.length, paint, width)
      .setAlignment(Layout.Alignment.ALIGN_NORMAL)
      .setIncludePad(false)
      .build()
  }

  private fun dp(value: Float) =
    TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value,
      resources.displayMetrics
    )

  private fun sp(value: Float) =
    TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_SP,
      value,
      resources.displayMetrics
    )
}
