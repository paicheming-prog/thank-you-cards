import SwiftUI
import Capacitor
import Photos

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        MainViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// 註冊 App 內建的原生外掛（不依賴第三方套件）
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(PhotoSaverPlugin())
    }
}

/// 把卡片 PNG 存進「照片」。只要求「僅加入照片」權限（addOnly），不讀取使用者相簿。
/// JS：Capacitor.Plugins.PhotoSaver.saveImage({ data: 'data:image/png;base64,...' })
@objc(PhotoSaverPlugin)
public class PhotoSaverPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PhotoSaverPlugin"
    public let jsName = "PhotoSaver"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "saveImage", returnType: CAPPluginReturnPromise)
    ]

    @objc func saveImage(_ call: CAPPluginCall) {
        guard var b64 = call.getString("data") else {
            call.reject("缺少圖片資料")
            return
        }
        if let comma = b64.firstIndex(of: ",") {
            b64 = String(b64[b64.index(after: comma)...])
        }
        guard let data = Data(base64Encoded: b64), UIImage(data: data) != nil else {
            call.reject("圖片格式錯誤")
            return
        }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
            guard status == .authorized || status == .limited else {
                call.reject("沒有加入照片的權限", "PERMISSION_DENIED")
                return
            }
            PHPhotoLibrary.shared().performChanges({
                // 以原始 PNG 資料存入，保留 1080×1440 畫質
                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: nil)
            }) { ok, error in
                if ok {
                    call.resolve()
                } else {
                    call.reject(error?.localizedDescription ?? "儲存失敗")
                }
            }
        }
    }
}
