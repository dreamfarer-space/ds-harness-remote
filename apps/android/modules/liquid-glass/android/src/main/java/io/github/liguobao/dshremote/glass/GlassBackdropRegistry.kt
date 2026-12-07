package io.github.liguobao.dshremote.glass

import java.lang.ref.WeakReference
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList

/**
 * Lightweight weak-reference registry binding a single-pass [GlassBackdropHostView]
 * to its sibling floating glass consumers by string `backdropId`.
 */
object GlassBackdropRegistry {
  interface GlassConsumer {
    val isSamplingBackdrop: Boolean
    fun onBackdropUpdated()
  }

  private val hosts = ConcurrentHashMap<String, WeakReference<GlassBackdropHostView>>()
  private val consumers = ConcurrentHashMap<String, CopyOnWriteArrayList<WeakReference<GlassConsumer>>>()

  fun registerHost(backdropId: String, host: GlassBackdropHostView) {
    if (backdropId.isEmpty()) return
    hosts[backdropId] = WeakReference(host)
    notifyConsumers(backdropId)
  }

  fun unregisterHost(backdropId: String, host: GlassBackdropHostView) {
    if (backdropId.isEmpty()) return
    val current = hosts[backdropId]?.get()
    if (current == null || current === host) {
      hosts.remove(backdropId)
    }
  }

  fun getHost(backdropId: String): GlassBackdropHostView? {
    if (backdropId.isEmpty()) return null
    val host = hosts[backdropId]?.get()
    if (host == null) {
      hosts.remove(backdropId)
    }
    return host
  }

  fun registerConsumer(backdropId: String, consumer: GlassConsumer) {
    if (backdropId.isEmpty()) return
    val list = consumers.computeIfAbsent(backdropId) { CopyOnWriteArrayList() }
    prune(list)
    if (list.none { it.get() === consumer }) {
      list.add(WeakReference(consumer))
    }
    hosts[backdropId]?.get()?.onConsumerDemandChanged()
  }

  fun unregisterConsumer(backdropId: String, consumer: GlassConsumer) {
    if (backdropId.isEmpty()) return
    val list = consumers[backdropId] ?: return
    list.removeAll { ref ->
      val item = ref.get()
      item == null || item === consumer
    }
    if (list.isEmpty()) {
      consumers.remove(backdropId)
    }
    hosts[backdropId]?.get()?.onConsumerDemandChanged()
  }

  fun hasActiveConsumer(backdropId: String): Boolean {
    if (backdropId.isEmpty()) return false
    val list = consumers[backdropId] ?: return false
    var active = false
    var hasDead = false
    for (ref in list) {
      val item = ref.get()
      if (item == null) {
        hasDead = true
      } else if (item.isSamplingBackdrop) {
        active = true
      }
    }
    if (hasDead) prune(list)
    return active
  }

  fun notifyConsumerDemandChanged(backdropId: String) {
    if (backdropId.isEmpty()) return
    hosts[backdropId]?.get()?.onConsumerDemandChanged()
  }

  fun notifyConsumers(backdropId: String) {
    if (backdropId.isEmpty()) return
    val list = consumers[backdropId] ?: return
    var hasDead = false
    for (ref in list) {
      val item = ref.get()
      if (item == null) {
        hasDead = true
      } else if (item.isSamplingBackdrop) {
        item.onBackdropUpdated()
      }
    }
    if (hasDead) prune(list)
  }

  private fun prune(list: CopyOnWriteArrayList<WeakReference<GlassConsumer>>) {
    list.removeAll { it.get() == null }
  }
}
