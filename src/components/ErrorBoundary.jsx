import { Component } from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, errorMessage: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Đã xảy ra lỗi không mong muốn trên giao diện.',
    }
  }

  componentDidCatch(error, info) {
    console.error('[Study Connect ErrorBoundary]', error, info)
  }

  handleReload = () => {
    window.location.reload()
  }

  handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: '' })
    window.location.assign('/courses')
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-red-200 rounded-2xl shadow-xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Đã xảy ra sự cố hiển thị</h1>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Study Connect gặp lỗi tạm thời trong quá trình kết xuất trang. Bạn hãy tải lại trang hoặc quay về danh sách môn học.
            </p>
            {this.state.errorMessage && (
              <div className="mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-600 break-words text-left">
                {this.state.errorMessage}
              </div>
            )}
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer transition"
            >
              <Home className="w-3.5 h-3.5" /> Về khóa học
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#004494] hover:bg-[#003575] text-white text-xs font-semibold cursor-pointer transition"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Tải lại trang
            </button>
          </div>
        </div>
      </div>
    )
  }
}
