import type { Request, Response } from 'express'
import multer from 'multer'
import type { Upload } from '../../checks/check-service.ts'

export type UploadError = 'no-file' | 'not-csv' | 'empty' | 'too-large' | 'unreadable'
export type UploadOutcome = { upload: Upload } | { error: UploadError }
export type UploadReader = (req: Request, res: Response) => Promise<UploadOutcome>

// Only what is cheap to know without reading the file. The contents are checked later, by the worker.
function isCsv (file: Express.Multer.File): boolean {
  return file.originalname.toLowerCase().endsWith('.csv') || file.mimetype === 'text/csv'
}

function validate (file: Express.Multer.File | undefined): UploadOutcome {
  if (file === undefined) return { error: 'no-file' }
  if (!isCsv(file)) return { error: 'not-csv' }
  if (file.size === 0) return { error: 'empty' }

  return { upload: { filename: file.originalname, bytes: file.buffer } }
}

export function createUploadReader (maxBytes: number): UploadReader {
  const parseForm = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1 },
  }).single('file')

  return function readUpload (req, res) {
    return new Promise((resolve) => {
      parseForm(req, res, function afterParse (error) {
        // multer reports a broken limit as an error. Any limit other than size means the form was not as expected.
        if (error instanceof multer.MulterError) {
          resolve({ error: error.code === 'LIMIT_FILE_SIZE' ? 'too-large' : 'no-file' })
        } else if (error) {
          // multer only reads the request here, so any other error means the body could not be read.
          // That is the client's mistake, for example a form cut off part way, so it is not a 500.
          resolve({ error: 'unreadable' })
        } else {
          resolve(validate(req.file))
        }
      })
    })
  }
}
