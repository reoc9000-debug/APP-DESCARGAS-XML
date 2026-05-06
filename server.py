import fitz  # PyMuPDF
from fastapi import FastAPI, UploadFile, File, Form
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
import io

app = FastAPI()

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

PROFILES = {
    "prof_recommended": {"quality": 45, "dpi_threshold": 144, "dpi_target": 120, "raster": False},
    "prof_high": {"quality": 75, "dpi_threshold": 200, "dpi_target": 180, "raster": False},
    "prof_extreme": {"quality": 20, "dpi_threshold": 0, "dpi_target": 72, "raster": False},
    "prof_ultra": {"quality": 15, "dpi_threshold": 0, "dpi_target": 60, "raster": True}
}

@app.get("/health")
async def health_check():
    return {"status": "online", "engine": "PyMuPDF 1.27.x", "port": 8080}

@app.post("/compress")
async def compress_pdf(file: UploadFile = File(...), mode: str = Form("prof_recommended"), grayscale: bool = Form(False)):
    print(f"\n--- COMPRESIÓN PORT 8080 ---")
    print(f"Archivo: {file.filename} | Modo: {mode}")
    
    try:
        input_bytes = await file.read()
        original_size = len(input_bytes)
        doc = fitz.open(stream=input_bytes, filetype="pdf")
        
        profile = PROFILES.get(mode, PROFILES["prof_recommended"])
        
        if profile.get("raster") or mode == "prof_ultra":
            print("Ejecutando Rasterización Total...")
            new_doc = fitz.open()
            for page in doc:
                pix = page.get_pixmap(dpi=100, colorspace=fitz.csGRAY if grayscale else fitz.csRGB)
                img_data = pix.tobytes("jpg", quality=profile["quality"])
                new_page = new_doc.new_page(width=page.rect.width, height=page.rect.height)
                new_page.insert_image(new_page.rect, stream=img_data)
            
            output_buffer = io.BytesIO()
            new_doc.save(output_buffer, garbage=4, deflate=True)
            compressed_bytes = output_buffer.getvalue()
            new_doc.close()
            doc.close()
        else:
            print("Ejecutando Optimización Estructural...")
            try:
                doc.subset_fonts()
                doc.rewrite_images(
                    quality=profile["quality"],
                    dpi_threshold=profile["dpi_threshold"],
                    dpi_target=profile["dpi_target"],
                    lossless=True,
                    set_to_gray=grayscale
                )
            except: pass
            
            output_buffer = io.BytesIO()
            doc.save(
                output_buffer,
                garbage=4,
                deflate=True,
                deflate_images=True,
                deflate_fonts=True,
                clean=True,
                use_objstms=1
            )
            compressed_bytes = output_buffer.getvalue()
            doc.close()

        print(f"Resultado: {len(compressed_bytes)/1024:.1f} KB (Antes: {original_size/1024:.1f} KB)")
        
        return Response(
            content=compressed_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=compressed_{file.filename}"}
        )
    except Exception as e:
        print(f"ERROR: {e}")
        return Response(content=str(e), status_code=500)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)