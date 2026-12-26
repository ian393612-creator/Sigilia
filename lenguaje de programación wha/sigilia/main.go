// Taller de Sellos: sirve la interfaz incrustada en 127.0.0.1 y la abre en una ventana de aplicación.
package main

import (
	"embed"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync"
	"time"
)

//go:embed web
var files embed.FS

const port = "47813" // fijo para que la página guardada se recupere al reabrir

var (
	mu       sync.Mutex
	windows  int
	lastSeen = time.Now()
	opened   bool
)

func alive(w http.ResponseWriter, r *http.Request) {
	f, ok := w.(http.Flusher)
	if !ok {
		return
	}
	w.Header().Set("Content-Type", "text/event-stream")
	w.Write([]byte(": hola\n\n"))
	f.Flush()
	mu.Lock()
	windows++
	opened = true
	mu.Unlock()
	<-r.Context().Done()
	mu.Lock()
	windows--
	lastSeen = time.Now()
	mu.Unlock()
}

func openWindow(url string) {
	if runtime.GOOS == "windows" {
		for _, root := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LocalAppData")} {
			for _, exe := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`} {
				path := filepath.Join(root, exe)
				if _, err := os.Stat(path); root != "" && err == nil {
					if exec.Command(path, "--app="+url, "--window-size=1360,860").Start() == nil {
						return
					}
				}
			}
		}
		exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
		return
	}
	exec.Command("xdg-open", url).Start()
}

func main() {
	url := "http://127.0.0.1:" + port + "/"
	ln, err := net.Listen("tcp", "127.0.0.1:"+port)
	if err != nil {
		// Puede que el taller ya esté abierto: se abre otra ventana y listo.
		c := http.Client{Timeout: time.Second}
		if res, e := c.Get(url + "soy-el-taller"); e == nil && res.StatusCode == http.StatusNoContent {
			openWindow(url)
			return
		}
		if ln, err = net.Listen("tcp", "127.0.0.1:0"); err != nil {
			return
		}
		url = "http://" + ln.Addr().String() + "/"
	}
	web, _ := fs.Sub(files, "web")
	mux := http.NewServeMux()
	mux.Handle("/", http.FileServer(http.FS(web)))
	mux.HandleFunc("/vivo", alive)
	mux.HandleFunc("/soy-el-taller", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusNoContent) })
	go func() {
		for range time.Tick(time.Second) {
			mu.Lock()
			idle := windows == 0 && time.Since(lastSeen) > map[bool]time.Duration{true: 8 * time.Second, false: 2 * time.Minute}[opened]
			mu.Unlock()
			if idle {
				os.Exit(0)
			}
		}
	}()
	if os.Getenv("SELLOS_SIN_VENTANA") == "" {
		go openWindow(url)
	}
	http.Serve(ln, mux)
}
